/**
 * User Controller
 *
 * Downward leader provisioning (Province -> District -> Sector -> Cell), subordinate
 * listing, and the Admin user directory / bootstrap checklist / activation toggles.
 * Unexpected errors go to the global error handler.
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import { ROLE_BY_DEPTH, ROLE_DEPTH, LEADER_ROLES, getLeaderDepth } from '../utils/accessPolicy.js';
import { getLocationByCode, getLocationsByLevel } from '../utils/locationLoader.js';
import { queueTemplatedEmail } from '../utils/emailService.js';

const LEVEL_NAMES = { 2: 'district', 3: 'sector', 4: 'cell' };
const MIN_PASSWORD_LENGTH = 6;
const MAX_DIRECTORY_LIMIT = 100;
const MAX_SUBORDINATES = 1000;
const ALL_ROLES = ['Citizen', 'Admin', ...LEADER_ROLES];

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Role a leader is allowed to create: one tier directly below their own. */
const childRoleOf = (user) => {
  const depth = getLeaderDepth(user);
  return depth && depth < 4 ? ROLE_BY_DEPTH[depth + 1] : null;
};

const underCode = (code) => ({ $regex: `^${escapeRegex(code)}-` });

const parseActive = (raw) => {
  if (raw === undefined || raw === '') return { value: undefined };
  if (raw === 'true' || raw === true) return { value: true };
  if (raw === 'false' || raw === false) return { value: false };
  return { error: true };
};

/** `isActive: true` also matches legacy users without the field. */
const activeFilter = (active) => (active ? { isActive: { $ne: false } } : { isActive: false });

const stringQueryError = (query) => {
  for (const [key, value] of Object.entries(query)) {
    if (typeof value !== 'string') return `Invalid query parameter: ${key}`;
  }
  return null;
};

const parseBodyActive = (body) => {
  const value = body?.isActive;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return null;
};

/**
 * POST /api/users/subordinates
 * Province -> District Leader, District -> Sector Leader, Sector -> Cell Leader.
 */
export const createSubordinate = async (req, res) => {
  const body = req.body ?? {};
  const childRole = childRoleOf(req.user);

  if (!childRole) return fail(res, 403, 'You are not allowed to create subordinate leaders');

  if (body.role !== undefined && body.role !== childRole) {
    return fail(res, 400, `A ${req.user.role} can only create a ${childRole}`);
  }

  const { email, password, fullName, phoneNumber, assignedLocationId } = body;
  if (![email, password, fullName, phoneNumber, assignedLocationId].every(isNonEmptyString)) {
    return fail(
      res, 400,
      'All fields are required: email, password, fullName, phoneNumber, assignedLocationId'
    );
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return fail(res, 400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const preferredLanguage = body.preferredLanguage ?? 'en';
  if (!['en', 'rw'].includes(preferredLanguage)) {
    return fail(res, 400, "preferredLanguage must be 'en' or 'rw'");
  }

  const childDepth = getLeaderDepth(req.user) + 1;
  const location = getLocationByCode(assignedLocationId);
  if (!location || location.code.split('-').length !== childDepth) {
    return fail(res, 400, `${childRole} must be assigned to a valid ${LEVEL_NAMES[childDepth]} code`);
  }
  if (!assignedLocationId.startsWith(`${req.user.assignedLocationId}-`)) {
    return fail(res, 403, 'You can only create leaders inside your own area');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return fail(res, 409, 'User with this email already exists');
  }
  if (await User.exists({ phoneNumber: phoneNumber.trim() })) {
    return fail(res, 409, 'User with this phone number already exists');
  }

  const leader = await User.create({
    email: normalizedEmail,
    password,
    fullName,
    phoneNumber,
    role: childRole,
    assignedLocationId,
    supervisorId: req.user._id,
    preferredLanguage,
  });

  queueTemplatedEmail(leader.email, 'leaderWelcome', leader.preferredLanguage, {
    fullName: leader.fullName,
    role: leader.role,
    jurisdictionName: location.name,
    jurisdictionLevel: location.level,
    createdBy: req.user.fullName,
  });

  res.status(201).json({
    status: 'success',
    message: 'Leader created successfully',
    data: { leader: leader.toSafeObject() },
  });
};

/**
 * GET /api/users/subordinates
 * Leaders strictly below the caller's tier and inside their area. Admin sees every leader,
 * Country Leader every Province-to-Cell leader.
 */
export const listSubordinates = async (req, res) => {
  const queryError = stringQueryError(req.query);
  if (queryError) return fail(res, 400, queryError);

  const { role, locationCode } = req.query;
  const active = parseActive(req.query.active);
  if (active.error) return fail(res, 400, "active must be 'true' or 'false'");

  const callerDepth = getLeaderDepth(req.user);
  const isNational = req.user.role === 'Admin' || req.user.role === 'Country Leader';

  if (!isNational && !callerDepth) return fail(res, 403, 'You are not allowed to list subordinates');

  const respond = (leaders) =>
    res.status(200).json({ status: 'success', results: leaders.length, data: { leaders } });

  // Cell Leaders have no lower tier.
  if (!isNational && callerDepth >= 4) return respond([]);

  const allowedRoles = isNational
    ? req.user.role === 'Admin' ? LEADER_ROLES : Object.keys(ROLE_DEPTH)
    : Object.keys(ROLE_DEPTH).filter((r) => ROLE_DEPTH[r] > callerDepth);

  if (role !== undefined && !allowedRoles.includes(role)) {
    return fail(res, 400, `role must be one of: ${allowedRoles.join(', ')}`);
  }

  const and = [{ role: role ? role : { $in: allowedRoles } }];

  if (!isNational) and.push({ assignedLocationId: underCode(req.user.assignedLocationId) });
  if (active.value !== undefined) and.push(activeFilter(active.value));
  if (locationCode) {
    and.push({ $or: [{ assignedLocationId: locationCode }, { assignedLocationId: underCode(locationCode) }] });
  }

  const leaders = await User.find({ $and: and })
    .select('-password')
    .sort({ role: 1, assignedLocationId: 1, fullName: 1 })
    .limit(MAX_SUBORDINATES);

  respond(leaders.map((leader) => leader.toSafeObject()));
};

/**
 * GET /api/users/admin/directory
 */
export const getDirectory = async (req, res) => {
  const queryError = stringQueryError(req.query);
  if (queryError) return fail(res, 400, queryError);

  const { role, search } = req.query;
  const active = parseActive(req.query.active);
  if (active.error) return fail(res, 400, "active must be 'true' or 'false'");
  if (role !== undefined && !ALL_ROLES.includes(role)) {
    return fail(res, 400, `role must be one of: ${ALL_ROLES.join(', ')}`);
  }

  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
  if (!Number.isInteger(page) || page < 1) return fail(res, 400, 'page must be a positive integer');
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_DIRECTORY_LIMIT) {
    return fail(res, 400, `limit must be an integer between 1 and ${MAX_DIRECTORY_LIMIT}`);
  }

  const and = [];
  if (role) and.push({ role });
  if (active.value !== undefined) and.push(activeFilter(active.value));
  if (search?.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim().slice(0, 100)), 'i');
    and.push({ $or: [{ fullName: pattern }, { email: pattern }, { phoneNumber: pattern }] });
  }
  const filter = and.length ? { $and: and } : {};

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('-password')
      .sort({ createdAt: -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  res.status(200).json({
    status: 'success',
    results: users.length,
    data: {
      users: users.map((user) => user.toSafeObject()),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
};

const leaderSummary = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  isActive: user.isActive !== false,
});

/**
 * GET /api/users/admin/bootstrap-status
 * The "1 + 5" checklist: one Country Leader and one Province Leader per province.
 * A slot counts as assigned when any leader exists for it (isActive is reported alongside).
 */
export const getBootstrapStatus = async (req, res) => {
  const [countryLeaders, provinceLeaders] = await Promise.all([
    User.find({ role: 'Country Leader' }).select('fullName email isActive createdAt').sort({ createdAt: 1 }),
    User.find({ role: 'Province Leader' }).select('fullName email isActive assignedLocationId createdAt').sort({ createdAt: 1 }),
  ]);

  // Prefer an active leader when a province somehow has several.
  const countryLeader = countryLeaders.find((u) => u.isActive !== false) ?? countryLeaders[0] ?? null;

  const provinces = getLocationsByLevel('Province').map((province) => {
    const leaders = provinceLeaders.filter((u) => u.assignedLocationId === province.code);
    const leader = leaders.find((u) => u.isActive !== false) ?? leaders[0] ?? null;
    return {
      code: province.code,
      name: province.name,
      assigned: Boolean(leader),
      leader: leader ? leaderSummary(leader) : null,
    };
  });

  const assignedProvinces = provinces.filter((p) => p.assigned).length;

  res.status(200).json({
    status: 'success',
    data: {
      countryLeader: {
        exists: Boolean(countryLeader),
        isActive: countryLeader ? countryLeader.isActive !== false : false,
        leader: countryLeader ? leaderSummary(countryLeader) : null,
      },
      provinces,
      summary: {
        assignedProvinces,
        totalProvinces: provinces.length,
        complete: Boolean(countryLeader) && assignedProvinces === provinces.length,
      },
    },
  });
};

/**
 * PATCH /api/users/admin/:id/status   body: { isActive: boolean }
 */
export const setUserStatus = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return fail(res, 400, 'Invalid user id');

  const isActive = parseBodyActive(req.body);
  if (isActive === null) return fail(res, 400, 'isActive must be true or false');

  const target = await User.findById(id).select('-password');
  if (!target) return fail(res, 404, 'User not found');

  if (!isActive) {
    if (String(target._id) === String(req.user._id)) {
      return fail(res, 400, 'You cannot deactivate your own account');
    }

    if (target.role === 'Admin' && target.isActive !== false) {
      const otherActiveAdmins = await User.countDocuments({
        role: 'Admin',
        isActive: { $ne: false },
        _id: { $ne: target._id },
      });
      if (otherActiveAdmins === 0) return fail(res, 409, 'Cannot deactivate the last active Admin');
    }
  }

  target.isActive = isActive;
  await target.save();

  res.status(200).json({
    status: 'success',
    message: isActive ? 'User activated' : 'User deactivated',
    data: { user: target.toSafeObject() },
  });
};

/**
 * PATCH /api/users/subordinates/:id/status   body: { isActive: boolean }
 * A leader may toggle only a direct subordinate (supervisorId === caller) inside their area.
 */
export const setSubordinateStatus = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return fail(res, 400, 'Invalid user id');

  const isActive = parseBodyActive(req.body);
  if (isActive === null) return fail(res, 400, 'isActive must be true or false');

  const callerDepth = getLeaderDepth(req.user);
  if (!callerDepth) return fail(res, 403, 'You are not allowed to manage subordinates');

  const target = await User.findById(id).select('-password');
  if (!target) return fail(res, 404, 'User not found');

  const targetDepth = ROLE_DEPTH[target.role];
  const allowed =
    String(target.supervisorId) === String(req.user._id) &&
    targetDepth > callerDepth &&
    typeof target.assignedLocationId === 'string' &&
    target.assignedLocationId.startsWith(`${req.user.assignedLocationId}-`);

  if (!allowed) return fail(res, 403, 'You can only manage your direct subordinates');

  target.isActive = isActive;
  await target.save();

  res.status(200).json({
    status: 'success',
    message: isActive ? 'User activated' : 'User deactivated',
    data: { user: target.toSafeObject() },
  });
};
