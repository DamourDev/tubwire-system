/**
 * Issue Controller
 *
 * Issue creation, listing, notes, lifecycle (status, citizen veto/confirmation,
 * leader escalation) and stats. Visibility and permissions come from
 * utils/accessPolicy.js; unexpected errors go to the global error handler.
 */

import mongoose from 'mongoose';
import Issue, { ISSUE_CATEGORIES, ISSUE_STATUSES } from '../models/Issue.js';
import { nextTrackingId } from '../models/Counter.js';
import { getLocationByCode, getLocationsByLevel } from '../utils/locationLoader.js';
import {
  LEADER_ROLES,
  buildIssueQueryFilter,
  canAccessIssue,
  canChangeStatus,
  citizenDisplayName,
  getIssueDepth,
  isIssueAuthor,
  sanitizeIssueForViewer,
  sanitizeNotesForViewer,
} from '../utils/accessPolicy.js';
import { notifyTierLeaders, notifyUsers } from '../utils/issueNotifications.js';
import { cleanupUploadedFiles, mediaTypeOf, toMediaUrl } from '../middleware/uploadMiddleware.js';

const CITIZEN_FIELDS = 'fullName email phoneNumber';
const REASON_CODES = ['not_fixed', 'partial_repair', 'no_response', 'other'];
const OVERDUE_PENDING_DAYS = 3;
const OVERDUE_IN_PROGRESS_DAYS = 7;
const MIN_SAMPLES_FOR_AVG_RESPONSE = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

/** Reject a request and remove any files uploaded with it. */
const reject = (req, res, status, message) => {
  cleanupUploadedFiles(req.files);
  return fail(res, status, message);
};

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const loadIssue = (id) => Issue.findById(id).populate('citizenId', CITIZEN_FIELDS);

const view = (issue, user) => sanitizeIssueForViewer(issue, user);

const addTimelineNote = (issue, user, { text, kind = 'comment', reasonCode = null }) => {
  issue.notes.push({
    authorName: user.fullName,
    authorRole: user.role,
    authorId: user._id,
    textNote: text,
    kind,
    reasonCode,
    timestamp: new Date(),
  });
};

/**
 * Validate a locationPath: every code exists and forms a contiguous parent-child
 * chain starting at a Province. Returns an error message or null.
 */
const validateLocationPath = (path) => {
  if (!Array.isArray(path) || path.length < 1 || path.length > 5) {
    return 'locationPath must be an array of 1 to 5 location codes';
  }

  for (let i = 0; i < path.length; i++) {
    const location = typeof path[i] === 'string' ? getLocationByCode(path[i]) : null;
    if (!location) return `Unknown location code in locationPath at position ${i + 1}`;

    const expectedParent = i === 0 ? null : path[i - 1];
    if (location.code.split('-').length !== i + 1 || (location.parentCode ?? null) !== expectedParent) {
      return 'locationPath is not a valid chain from Province downwards';
    }
  }
  return null;
};

const parseJsonField = (value) => {
  if (typeof value !== 'string') return { value };
  try {
    return { value: JSON.parse(value) };
  } catch {
    return { error: true };
  }
};

const parseCoordinates = (raw) => {
  if (raw === undefined || raw === null || raw === '') return { value: null };

  const parsed = parseJsonField(raw);
  if (parsed.error) return { error: 'coordinates must be valid JSON' };

  const { lat, lng } = parsed.value ?? {};
  const toNumber = (v) =>
    typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  const latitude = toNumber(lat);
  const longitude = toNumber(lng);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { error: 'coordinates.lat and coordinates.lng must be numbers' };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { error: 'coordinates are out of range' };
  }
  return { value: { lat: latitude, lng: longitude } };
};

const parseBoolean = (raw) => {
  if (raw === undefined || raw === null || raw === '') return { value: false };
  if (raw === true || raw === 'true' || raw === '1' || raw === 'on') return { value: true };
  if (raw === false || raw === 'false' || raw === '0' || raw === 'off') return { value: false };
  return { error: true };
};

/**
 * Pick the new (strictly higher) target tier for an escalation.
 * Returns { code, depth } or { error }.
 */
const resolveHigherTarget = (issue, requested) => {
  const currentDepth = getIssueDepth(issue);

  if (currentDepth <= 1) {
    return { error: 'Issue is already at the highest level (Province) and cannot be escalated further' };
  }

  if (requested === undefined || requested === null || requested === '') {
    const code = issue.locationPath[currentDepth - 2];
    return code ? { code, depth: currentDepth - 1 } : { error: 'Cannot determine the next higher level' };
  }

  if (typeof requested !== 'string') return { error: 'targetJurisdictionLevel must be a location code' };

  const index = issue.locationPath.indexOf(requested);
  if (index < 0) return { error: "Target level must be one of the levels in this issue's location path" };
  if (index + 1 >= currentDepth) return { error: 'Target level must be strictly higher than the current level' };

  return { code: requested, depth: index + 1 };
};

const parseReasonCode = (raw, { restrict }) => {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  if (typeof raw !== 'string') return { error: 'reasonCode must be a string' };
  if (restrict && !REASON_CODES.includes(raw)) {
    return { error: `reasonCode must be one of: ${REASON_CODES.join(', ')}` };
  }
  if (!restrict && !/^[a-z_]{1,40}$/.test(raw)) return { error: 'Invalid reasonCode' };
  return { value: raw };
};

const optionalText = (raw, name, max = 2000) => {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  if (typeof raw !== 'string') return { error: `${name} must be a string` };
  const value = raw.trim();
  if (value.length > max) return { error: `${name} cannot exceed ${max} characters` };
  return { value: value || null };
};

const overdueFilter = (now = Date.now()) => ({
  $or: [
    { status: 'Pending', createdAt: { $lt: new Date(now - OVERDUE_PENDING_DAYS * DAY_MS) } },
    { status: 'In Progress', createdAt: { $lt: new Date(now - OVERDUE_IN_PROGRESS_DAYS * DAY_MS) } },
  ],
});

/**
 * Create new issue (Citizen only)
 */
export const createIssue = async (req, res) => {
  const body = req.body ?? {};

  if (req.user.role !== 'Citizen') {
    return reject(req, res, 403, 'Only citizens can report issues');
  }

  const { title, description, category, targetJurisdictionLevel } = body;

  if (![title, description, category, targetJurisdictionLevel].every(isNonEmptyString) || !body.locationPath) {
    return reject(
      req, res, 400,
      'All fields are required: title, description, category, targetJurisdictionLevel, locationPath'
    );
  }

  if (!ISSUE_CATEGORIES.includes(category)) {
    return reject(req, res, 400, `Invalid category. Must be one of: ${ISSUE_CATEGORIES.join(', ')}`);
  }

  const parsedPath = parseJsonField(body.locationPath);
  if (parsedPath.error) return reject(req, res, 400, 'locationPath must be valid JSON');

  const locationPath = parsedPath.value;
  const pathError = validateLocationPath(locationPath);
  if (pathError) return reject(req, res, 400, pathError);

  const targetIndex = locationPath.indexOf(targetJurisdictionLevel);
  if (targetIndex < 0) {
    return reject(req, res, 400, 'targetJurisdictionLevel must be one of the codes in locationPath');
  }

  const coordinates = parseCoordinates(body.coordinates);
  if (coordinates.error) return reject(req, res, 400, coordinates.error);

  const anonymous = parseBoolean(body.isAnonymous);
  if (anonymous.error) return reject(req, res, 400, 'isAnonymous must be a boolean');

  const files = req.files || [];
  const mediaUrls = files.map(toMediaUrl);

  let issue;
  try {
    issue = await Issue.create({
      trackingId: await nextTrackingId(),
      title,
      description,
      category,
      targetJurisdictionLevel,
      targetDepth: targetIndex + 1,
      locationPath,
      status: 'Pending',
      mediaUrl: mediaUrls[0] ?? null,
      mediaUrls,
      mediaType: files.length ? mediaTypeOf(files[0]) : null,
      citizenId: req.user._id,
      isAnonymous: anonymous.value,
      coordinates: coordinates.value,
      notes: [{
        authorName: req.user.fullName,
        authorRole: req.user.role,
        authorId: req.user._id,
        textNote: 'Issue reported',
        kind: 'system',
        timestamp: new Date(),
      }],
    });
  } catch (error) {
    cleanupUploadedFiles(files);
    throw error;
  }

  const location = getLocationByCode(targetJurisdictionLevel);
  void notifyTierLeaders(targetJurisdictionLevel, {
    type: 'system',
    title: 'New Issue Reported',
    message: `New ${category} issue "${issue.title}" (${issue.trackingId}) was reported in ${location.name}.`,
    issueId: issue._id,
    emailSubject: `New issue in ${location.name}: ${issue.trackingId}`,
    email: {
      heading: `New issue: ${issue.title}`,
      intro: `A new issue has been reported in your jurisdiction (${location.name}).`,
      fields: [
        ['Tracking ID', issue.trackingId],
        ['Category', category],
        ['Description', issue.description],
      ],
      footer: 'Please review and take appropriate action.',
    },
  });

  const populated = await loadIssue(issue._id);

  res.status(201).json({
    status: 'success',
    message: 'Issue reported successfully',
    data: { issue: view(populated, req.user) },
  });
};

/**
 * Get issues visible to the user, with optional filters.
 * Filters are always intersected (via $and) with the user's visibility filter,
 * so no query parameter can widen access.
 */
export const getIssues = async (req, res) => {
  const q = req.query;

  for (const [key, value] of Object.entries(q)) {
    if (typeof value !== 'string') return fail(res, 400, `Invalid query parameter: ${key}`);
  }

  const extras = [];

  if (q.status) {
    if (!ISSUE_STATUSES.includes(q.status)) return fail(res, 400, 'Invalid status filter');
    extras.push({ status: q.status });
  }

  if (q.category) {
    if (!ISSUE_CATEGORIES.includes(q.category)) return fail(res, 400, 'Invalid category filter');
    extras.push({ category: q.category });
  }

  ['province', 'district', 'sector', 'cell', 'village'].forEach((level, index) => {
    if (q[level]) extras.push({ [`locationPath.${index}`]: q[level] });
  });

  if (q.assignedTo) {
    if (!mongoose.isValidObjectId(q.assignedTo)) return fail(res, 400, 'Invalid assignedTo filter');
    extras.push({ assignedTo: new mongoose.Types.ObjectId(q.assignedTo) });
  }

  const dateRange = {};
  if (q.from) {
    const from = new Date(q.from);
    if (Number.isNaN(from.getTime())) return fail(res, 400, 'Invalid from date');
    dateRange.$gte = from;
  }
  if (q.to) {
    const to = new Date(q.to);
    if (Number.isNaN(to.getTime())) return fail(res, 400, 'Invalid to date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(q.to)) to.setUTCHours(23, 59, 59, 999);
    dateRange.$lte = to;
  }
  if (dateRange.$gte || dateRange.$lte) extras.push({ createdAt: dateRange });

  if (q.search) {
    const pattern = new RegExp(escapeRegex(q.search.trim().slice(0, 100)), 'i');
    extras.push({ $or: [{ title: pattern }, { trackingId: pattern }] });
  }

  if (q.overdue === 'true') extras.push(overdueFilter());

  const sorts = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    upvotes: { upvoteCount: -1, createdAt: -1 },
  };
  const sortKey = q.sort || 'newest';
  if (!sorts[sortKey]) {
    return fail(res, 400, `Invalid sort. Must be one of: ${Object.keys(sorts).join(', ')}`);
  }

  const filter = { $and: [buildIssueQueryFilter(req.user), ...extras] };

  const found = await Issue.find(filter).populate('citizenId', CITIZEN_FIELDS).sort(sorts[sortKey]);
  // Defense in depth for legacy documents.
  const issues = found.filter((issue) => canAccessIssue(req.user, issue));

  res.status(200).json({
    status: 'success',
    results: issues.length,
    data: { issues: issues.map((issue) => view(issue, req.user)) },
  });
};

/**
 * Get notes for an issue
 */
export const getIssueNotes = async (req, res) => {
  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');
  if (!canAccessIssue(req.user, issue)) {
    return fail(res, 403, 'You do not have permission to view notes for this issue');
  }

  res.status(200).json({
    status: 'success',
    data: { notes: sanitizeNotesForViewer(issue, req.user) },
  });
};

/**
 * Get single issue by ID
 */
export const getIssueById = async (req, res) => {
  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');
  if (!canAccessIssue(req.user, issue)) {
    return fail(res, 403, 'You do not have permission to view this issue');
  }

  res.status(200).json({
    status: 'success',
    data: { issue: view(issue, req.user) },
  });
};

/**
 * Add a comment to an issue
 */
export const addNote = async (req, res) => {
  const text = (req.body ?? {}).textNote;

  if (!isNonEmptyString(text)) return fail(res, 400, 'Note text is required');
  if (text.trim().length > 2000) return fail(res, 400, 'Note cannot exceed 2000 characters');

  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');
  if (!canAccessIssue(req.user, issue)) {
    return fail(res, 403, 'You do not have permission to add notes to this issue');
  }

  const textNote = text.trim();
  addTimelineNote(issue, req.user, { text: textNote, kind: 'comment' });
  await issue.save();

  const ref = issue.trackingId ?? String(issue._id);

  if (isIssueAuthor(req.user, issue)) {
    // Citizen commented: tell the leaders responsible for the current tier.
    void notifyTierLeaders(issue.targetJurisdictionLevel, {
      type: 'new_note',
      title: 'New Comment from Citizen',
      message: `${citizenDisplayName(issue)} commented on "${issue.title}" (${ref}).`,
      issueId: issue._id,
      emailSubject: `New comment on ${ref}`,
      email: {
        heading: `New comment: ${issue.title}`,
        intro: `${citizenDisplayName(issue)} added a comment.`,
        fields: [['Tracking ID', issue.trackingId], ['Status', issue.status]],
        quote: textNote,
      },
    });
  } else {
    // A leader/admin commented: tell the citizen.
    void notifyUsers([issue.citizenId], {
      type: 'new_note',
      title: 'New Update on Your Report',
      message: `${req.user.fullName} (${req.user.role}) added a note to "${issue.title}": ${textNote}`,
      issueId: issue._id,
      emailSubject: 'Update on Your Reported Issue',
      email: {
        heading: `Update on issue: ${issue.title}`,
        intro: `A new note has been added by ${req.user.fullName} (${req.user.role}).`,
        fields: [['Tracking ID', issue.trackingId], ['Current status', issue.status]],
        quote: textNote,
        footer: 'View your issue for more details.',
      },
    });
  }

  res.status(200).json({
    status: 'success',
    message: 'Note added successfully',
    data: { issue: view(issue, req.user) },
  });
};

const STATUS_TRANSITIONS = {
  'Pending': ['In Progress', 'Solved'],
  'In Progress': ['Solved', 'Pending'],
  'Reported to Higher Level': ['In Progress', 'Solved'],
};

/**
 * Update issue status (Province/District/Sector/Cell leaders only)
 */
export const updateStatus = async (req, res) => {
  const { status, note, resolutionNote } = req.body ?? {};

  if (!status) return reject(req, res, 400, 'Status is required');
  if (!ISSUE_STATUSES.includes(status)) {
    return reject(req, res, 400, `Invalid status. Must be one of: ${ISSUE_STATUSES.join(', ')}`);
  }

  const issue = await loadIssue(req.params.id);
  if (!issue) return reject(req, res, 404, 'Issue not found');

  if (!canChangeStatus(req.user, issue)) {
    return reject(req, res, 403, 'You do not have permission to change the status of this issue');
  }

  if (issue.status === 'Solved' || issue.status === 'Archived') {
    return reject(
      req, res, 409,
      `This issue is ${issue.status}. Only the reporting citizen can confirm or re-escalate a Solved issue.`
    );
  }

  const allowed = STATUS_TRANSITIONS[issue.status] ?? [];
  if (!allowed.includes(status)) {
    const hint = status === 'Reported to Higher Level' ? ' Use the escalate endpoint instead.' : '';
    return reject(req, res, 400, `Cannot change status from "${issue.status}" to "${status}".${hint}`);
  }

  const cleanNote = optionalText(note, 'note');
  if (cleanNote.error) return reject(req, res, 400, cleanNote.error);
  if (status === 'Pending' && !cleanNote.value) {
    return reject(req, res, 400, 'A note is required when moving an issue back to Pending');
  }

  const previous = issue.status;
  let timeline;

  if (status === 'Solved') {
    const resolution = optionalText(resolutionNote, 'resolutionNote');
    if (resolution.error) return reject(req, res, 400, resolution.error);
    if (!resolution.value) {
      return reject(req, res, 400, 'resolutionNote is required when marking an issue as Solved');
    }

    issue.resolutionNote = resolution.value;
    issue.resolutionMediaUrls.push(...(req.files || []).map(toMediaUrl));
    timeline = { text: `Marked as Solved: ${resolution.value}`, kind: 'resolution' };
  } else {
    timeline = {
      text: `Status changed from "${previous}" to "${status}"${
        cleanNote.value ? `. Note: ${cleanNote.value}` : ''
      }`,
      kind: 'system',
    };
  }

  issue.status = status;
  addTimelineNote(issue, req.user, timeline);

  try {
    await issue.save();
  } catch (error) {
    cleanupUploadedFiles(req.files);
    throw error;
  }

  const detail = status === 'Solved' ? issue.resolutionNote : cleanNote.value;

  void notifyUsers([issue.citizenId], {
    type: 'status_update',
    title: 'Your Report Status Changed',
    message: `"${issue.title}" has been updated to "${status}" by ${req.user.fullName}.${
      detail ? ` ${status === 'Solved' ? 'Resolution' : 'Note'}: ${detail}` : ''
    }`,
    issueId: issue._id,
    emailSubject: 'Status Update on Your Reported Issue',
    email: {
      heading: `Status update: ${issue.title}`,
      intro: `The status of your issue was updated by ${req.user.fullName} (${req.user.role}).`,
      fields: [['Tracking ID', issue.trackingId], ['New status', status]],
      quote: detail ?? undefined,
      footer:
        status === 'Solved'
          ? 'Please confirm the fix, or re-escalate it if the problem remains.'
          : 'Thank you for reporting this issue.',
    },
  });

  res.status(200).json({
    status: 'success',
    message: 'Status updated successfully',
    data: { issue: view(issue, req.user) },
  });
};

/**
 * Move an issue to a higher tier (shared by citizen re-escalation and leader escalation).
 * Returns the new target location.
 */
const applyEscalation = (issue, actor, target, { reason, reasonCode }) => {
  issue.status = 'Reported to Higher Level';
  issue.targetJurisdictionLevel = target.code;
  issue.targetDepth = target.depth;

  const location = getLocationByCode(target.code);
  addTimelineNote(issue, actor, {
    text: `Escalated to ${location.level} level (${location.name})${reason ? `. Reason: ${reason}` : ''}`,
    kind: 'escalation',
    reasonCode,
  });

  return location;
};

const notifyNewTier = (issue, location, { intro, reason }) =>
  notifyTierLeaders(location.code, {
    type: 'escalation',
    title: 'Issue Escalated to Your Jurisdiction',
    message: `"${issue.title}" (${issue.trackingId ?? issue._id}) was escalated to ${location.name}.`,
    issueId: issue._id,
    emailSubject: 'Issue Escalated to Your Jurisdiction',
    email: {
      heading: `Escalated issue: ${issue.title}`,
      intro: `${intro} (${location.name}).`,
      fields: [
        ['Tracking ID', issue.trackingId],
        ['Category', issue.category],
        ['Description', issue.description],
      ],
      quote: reason ?? undefined,
      footer: 'Please review and take appropriate action.',
    },
  });

/**
 * Citizen veto: re-escalate a Solved issue to a higher tier
 */
export const reEscalateIssue = async (req, res) => {
  const body = req.body ?? {};

  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');

  if (req.user.role !== 'Citizen' || !isIssueAuthor(req.user, issue)) {
    return fail(res, 403, 'Only the citizen who reported this issue can re-escalate it');
  }
  if (issue.status !== 'Solved') return fail(res, 409, 'Only Solved issues can be re-escalated');

  const reason = optionalText(body.reason ?? body.note ?? body.feedbackNote, 'reason');
  if (reason.error) return fail(res, 400, reason.error);

  const reasonCode = parseReasonCode(body.reasonCode, { restrict: true });
  if (reasonCode.error) return fail(res, 400, reasonCode.error);

  const target = resolveHigherTarget(issue, body.targetJurisdictionLevel ?? body.targetLevel);
  if (target.error) return fail(res, 400, target.error);

  issue.reEscalationCount = (issue.reEscalationCount || 0) + 1;
  const location = applyEscalation(issue, req.user, target, {
    reason: reason.value,
    reasonCode: reasonCode.value,
  });
  await issue.save();

  void notifyNewTier(issue, location, {
    intro: 'The citizen rejected the solution and re-escalated this issue to your jurisdiction',
    reason: reason.value,
  });
  void notifyUsers([issue.citizenId], {
    type: 'escalation',
    title: 'Issue Escalated to Higher Level',
    message: `Your report "${issue.title}" has been escalated to ${location.name} for review.`,
    issueId: issue._id,
  });

  res.status(200).json({
    status: 'success',
    message: 'Issue re-escalated successfully',
    data: { issue: view(issue, req.user), newTargetLevel: location },
  });
};

/**
 * Citizen confirms a Solved issue: archives it, with an optional 1-5 rating
 */
export const confirmIssue = async (req, res) => {
  const { rating, note } = req.body ?? {};

  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');

  if (req.user.role !== 'Citizen' || !isIssueAuthor(req.user, issue)) {
    return fail(res, 403, 'Only the citizen who reported this issue can confirm it');
  }
  if (issue.status !== 'Solved') return fail(res, 409, 'Only Solved issues can be confirmed');

  let satisfactionRating = null;
  if (rating !== undefined && rating !== null && rating !== '') {
    const value = typeof rating === 'string' && rating.trim() !== '' ? Number(rating) : rating;
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      return fail(res, 400, 'rating must be an integer between 1 and 5');
    }
    satisfactionRating = value;
  }

  const cleanNote = optionalText(note, 'note');
  if (cleanNote.error) return fail(res, 400, cleanNote.error);

  issue.status = 'Archived';
  issue.citizenConfirmedAt = new Date();
  issue.satisfactionRating = satisfactionRating;
  addTimelineNote(issue, req.user, {
    text: `Citizen confirmed the resolution${satisfactionRating ? ` (rating ${satisfactionRating}/5)` : ''}${
      cleanNote.value ? `. Note: ${cleanNote.value}` : ''
    }`,
    kind: 'system',
  });
  await issue.save();

  res.status(200).json({
    status: 'success',
    message: 'Issue confirmed and archived',
    data: { issue: view(issue, req.user) },
  });
};

/**
 * Leader escalation to a strictly higher tier
 */
export const escalateIssue = async (req, res) => {
  const body = req.body ?? {};

  const issue = await loadIssue(req.params.id);
  if (!issue) return fail(res, 404, 'Issue not found');

  if (!LEADER_ROLES.includes(req.user.role) || !canAccessIssue(req.user, issue)) {
    return fail(res, 403, 'You do not have permission to escalate this issue');
  }
  if (issue.status === 'Archived' || issue.status === 'Solved') {
    return fail(res, 409, `Issues with status "${issue.status}" cannot be escalated by a leader`);
  }

  const reason = optionalText(body.reason, 'reason');
  if (reason.error) return fail(res, 400, reason.error);
  if (!reason.value) return fail(res, 400, 'A reason is required to escalate an issue');

  const reasonCode = parseReasonCode(body.reasonCode, { restrict: false });
  if (reasonCode.error) return fail(res, 400, reasonCode.error);

  const target = resolveHigherTarget(issue, body.targetJurisdictionLevel ?? body.targetLevel);
  if (target.error) return fail(res, 400, target.error);

  const location = applyEscalation(issue, req.user, target, {
    reason: reason.value,
    reasonCode: reasonCode.value,
  });
  await issue.save();

  void notifyNewTier(issue, location, {
    intro: `${req.user.fullName} (${req.user.role}) escalated this issue to your jurisdiction`,
    reason: reason.value,
  });
  void notifyUsers([issue.citizenId], {
    type: 'escalation',
    title: 'Issue Escalated to Higher Level',
    message: `Your report "${issue.title}" has been escalated to ${location.name} for review.`,
    issueId: issue._id,
  });

  res.status(200).json({
    status: 'success',
    message: 'Issue escalated successfully',
    data: { issue: view(issue, req.user), newTargetLevel: location },
  });
};

/**
 * GET /api/issues/stats
 * Aggregate counts scoped strictly to what the user may see.
 */
export const getStats = async (req, res) => {
  const scope = buildIssueQueryFilter(req.user);
  const count = (extra = {}) => Issue.countDocuments({ $and: [scope, extra] });

  const [total, pending, inProgress, reportedToHigherLevel, solved, archived, overdue, ratings] =
    await Promise.all([
      count(),
      count({ status: 'Pending' }),
      count({ status: 'In Progress' }),
      count({ status: 'Reported to Higher Level' }),
      count({ status: 'Solved' }),
      count({ status: 'Archived' }),
      count(overdueFilter()),
      Issue.aggregate([
        { $match: { $and: [scope, { satisfactionRating: { $ne: null } }] } },
        { $group: { _id: null, avg: { $avg: '$satisfactionRating' } } },
      ]),
    ]);

  const avgSatisfaction = ratings.length ? Math.round(ratings[0].avg * 100) / 100 : null;

  res.status(200).json({
    status: 'success',
    data: {
      total,
      pending,
      inProgress,
      reportedToHigherLevel,
      // Alias kept for the existing dashboard client.
      escalated: reportedToHigherLevel,
      solved,
      archived,
      overdue,
      avgSatisfaction,
    },
  });
};

/**
 * GET /api/issues/public-stats
 * Aggregate numbers for the unauthenticated landing page.
 */
export const getPublicStats = async (req, res) => {
  const [total, solved, inProgress, response] = await Promise.all([
    Issue.countDocuments(),
    Issue.countDocuments({ status: { $in: ['Solved', 'Archived'] } }),
    Issue.countDocuments({ status: 'In Progress' }),
    Issue.aggregate([
      { $match: { status: { $in: ['Solved', 'Archived'] } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgMs: { $avg: { $subtract: ['$updatedAt', '$createdAt'] } },
        },
      },
    ]),
  ]);

  const enough = response.length > 0 && response[0].count >= MIN_SAMPLES_FOR_AVG_RESPONSE;
  const avgResponseTimeHours = enough ? Math.round((response[0].avgMs / 3600000) * 10) / 10 : null;

  res.status(200).json({
    status: 'success',
    data: {
      total,
      solved,
      inProgress,
      avgResponseTimeHours,
      districtsCovered: getLocationsByLevel('District').length,
    },
  });
};
