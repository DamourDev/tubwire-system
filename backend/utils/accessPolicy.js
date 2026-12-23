/**
 * Access Policy
 *
 * Single source of truth for who can see and act on issues.
 *
 * Depth: 1=Province, 2=District, 3=Sector, 4=Cell, 5=Village.
 * A leader at depth D sees/acts only on issues inside their assigned location
 * that are addressed to their own tier or a more local one (targetDepth >= D).
 * An issue addressed to a higher tier (smaller depth) is no longer theirs, e.g. a
 * Cell Leader (4) cannot see a District-targeted (2) issue in their cell.
 *
 * Delegation exception: the leader an issue is assigned to (issue.assignedTo) keeps access
 * even when targetDepth < their depth, as long as the issue is inside their geography.
 * Other leaders at that tier still cannot see it.
 */

export const ROLE_DEPTH = {
  'Province Leader': 1,
  'District Leader': 2,
  'Sector Leader': 3,
  'Cell Leader': 4,
};

export const ROLE_BY_DEPTH = Object.fromEntries(
  Object.entries(ROLE_DEPTH).map(([role, depth]) => [depth, role])
);

export const LEADER_ROLES = ['Country Leader', ...Object.keys(ROLE_DEPTH)];

const idString = (value) => (value?._id ?? value)?.toString();

export const locationDepth = (code) =>
  typeof code === 'string' && code ? code.split('-').length : null;

/**
 * Depth the issue is currently addressed to.
 */
export const getIssueDepth = (issue) => {
  if (issue.targetDepth !== undefined && issue.targetDepth !== null) return issue.targetDepth;
  return locationDepth(issue.targetJurisdictionLevel);
};

/**
 * Depth of a leader whose assigned location matches their role, else null.
 */
export const getLeaderDepth = (user) => {
  const depth = ROLE_DEPTH[user.role];
  if (!depth || !user.assignedLocationId) return null;
  return locationDepth(user.assignedLocationId) === depth ? depth : null;
};

const MATCH_NOTHING = { _id: { $exists: false } };

/**
 * MongoDB filter limiting issues to what the user may see.
 * Always combine with other filters via $and so nothing can widen it.
 */
export const buildIssueQueryFilter = (user) => {
  if (user.role === 'Admin' || user.role === 'Country Leader') return {};
  if (user.role === 'Citizen') return { citizenId: user._id };

  const depth = getLeaderDepth(user);
  if (!depth) return MATCH_NOTHING;

  // Legacy documents may lack targetDepth: fall back to the depth of the target code.
  const legacyTargetPattern = `^[0-9]+(-[0-9]+){${depth - 1},4}$`;

  return {
    [`locationPath.${depth - 1}`]: user.assignedLocationId,
    $or: [
      { targetDepth: { $gte: depth } },
      { targetDepth: null, targetJurisdictionLevel: { $regex: legacyTargetPattern } },
      { assignedTo: user._id },
    ],
  };
};

export const isAssignedTo = (user, issue) =>
  Boolean(user) && Boolean(issue?.assignedTo) && idString(issue.assignedTo) === idString(user._id);

export const isIssueAuthor = (user, issue) =>
  Boolean(user) && idString(issue.citizenId) === idString(user._id);

/**
 * Strict single-issue access check.
 */
export const canAccessIssue = (user, issue) => {
  if (!user || !issue) return false;
  if (user.role === 'Admin' || user.role === 'Country Leader') return true;
  if (user.role === 'Citizen') return isIssueAuthor(user, issue);

  const depth = getLeaderDepth(user);
  if (!depth) return false;

  if (issue.locationPath?.[depth - 1] !== user.assignedLocationId) return false;

  const targetDepth = getIssueDepth(issue);
  if (targetDepth && targetDepth >= depth) return true;

  // Delegated to this specific leader.
  return isAssignedTo(user, issue);
};

/**
 * Only Province/District/Sector/Cell leaders with access may change status.
 */
export const canChangeStatus = (user, issue) =>
  Boolean(user) && user.role in ROLE_DEPTH && canAccessIssue(user, issue);

const ANONYMOUS_NAME = 'Anonymous Citizen';

/**
 * Plain-object copy of an issue that is safe to send to `viewer`.
 * - never contains a password
 * - anonymous issues hide the citizen's identity from everyone except the author and Admin
 */
export const sanitizeIssueForViewer = (issue, viewer) => {
  const out = typeof issue.toObject === 'function' ? issue.toObject() : { ...issue };

  if (out.citizenId && typeof out.citizenId === 'object') delete out.citizenId.password;

  const privileged = viewer?.role === 'Admin';

  if (!privileged) {
    // Upvoter identities are internal.
    delete out.upvotes;
  }

  if (out.isAnonymous === true && !privileged && !isIssueAuthor(viewer, out)) {
    out.citizenId = { fullName: ANONYMOUS_NAME };
    out.notes = (out.notes || []).map((note) =>
      note.authorRole === 'Citizen'
        ? { ...note, authorName: ANONYMOUS_NAME, authorId: null }
        : note
    );
  }

  return out;
};

/**
 * Sanitize a list of notes for a viewer (used by the notes endpoint).
 */
export const sanitizeNotesForViewer = (issue, viewer) => sanitizeIssueForViewer(issue, viewer).notes;

/**
 * Display name for the citizen in messages sent to other users.
 */
export const citizenDisplayName = (issue) =>
  issue.isAnonymous ? ANONYMOUS_NAME : issue.citizenId?.fullName || 'Citizen';
