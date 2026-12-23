/**
 * Authentication Controller
 *
 * Handles authentication and user management operations.
 * Unexpected errors propagate to the global error handler (Express 5 forwards
 * rejected promises), which never leaks internals in production.
 */

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getLocationByCode } from '../utils/locationLoader.js';
import { queueTemplatedEmail } from '../utils/emailService.js';

const LEADER_TIERS = {
  'Province Leader': { depth: 1, level: 'Province' },
  'District Leader': { depth: 2, level: 'District' },
  'Sector Leader': { depth: 3, level: 'Sector' },
  'Cell Leader': { depth: 4, level: 'Cell' },
};

const LOCATION_LEVELS = ['province', 'district', 'sector', 'cell', 'village'];

const fail = (res, status, message) =>
  res.status(status).json({ status: 'error', message });

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

/**
 * Generate JWT token with user credentials
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      assignedLocationId: user.assignedLocationId
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

/**
 * Validate a defaultLocation payload against the hierarchy.
 * Returns { value } (normalized, missing levels = null) or { error }.
 */
const normalizeDefaultLocation = (input) => {
  const empty = Object.fromEntries(LOCATION_LEVELS.map((key) => [key, null]));

  if (input === null || input === '') return { value: empty };
  if (typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'defaultLocation must be an object' };
  }

  const value = { ...empty };
  let previousCode = null;
  let gap = false;

  for (let i = 0; i < LOCATION_LEVELS.length; i++) {
    const key = LOCATION_LEVELS[i];
    const raw = input[key];

    if (raw === undefined || raw === null || raw === '') {
      gap = true;
      continue;
    }
    if (typeof raw !== 'string') return { error: `defaultLocation.${key} must be a location code` };
    if (gap) return { error: 'defaultLocation must not skip levels' };

    const location = getLocationByCode(raw);
    if (!location || location.level.toLowerCase() !== key) {
      return { error: `defaultLocation.${key} is not a valid ${key} code` };
    }
    if ((location.parentCode ?? null) !== previousCode) {
      return { error: `defaultLocation.${key} does not belong to the selected parent location` };
    }

    value[key] = raw;
    previousCode = raw;
  }

  return { value };
};

/**
 * Admin-only endpoint to create system leaders
 */
export const createLeader = async (req, res) => {
  const { email, password, fullName, phoneNumber, role } = req.body;
  const assignedLocationId =
    req.body.assignedLocationId === undefined ? null : req.body.assignedLocationId;

  if (![email, password, fullName, phoneNumber, role].every(isNonEmptyString)) {
    return fail(res, 400, 'All fields are required: email, password, fullName, phoneNumber, role');
  }

  const validLeaderRoles = ['Country Leader', ...Object.keys(LEADER_TIERS)];
  if (!validLeaderRoles.includes(role)) {
    return fail(res, 400, `Invalid role. Must be one of: ${validLeaderRoles.join(', ')}`);
  }

  if (role === 'Country Leader') {
    if (assignedLocationId !== null) {
      return fail(res, 400, 'Country Leader should not have an assignedLocationId (should be null)');
    }
    if (await User.exists({ role: 'Country Leader' })) {
      return fail(res, 409, 'A Country Leader already exists');
    }
  } else {
    const tier = LEADER_TIERS[role];
    const location = typeof assignedLocationId === 'string' ? getLocationByCode(assignedLocationId) : null;

    if (!location || location.level !== tier.level || location.code.split('-').length !== tier.depth) {
      return fail(res, 400, `${role} must have a valid ${tier.level.toLowerCase()} code as assignedLocationId`);
    }

    if (role === 'Province Leader' && (await User.exists({ role, assignedLocationId }))) {
      return fail(res, 409, 'This province already has a Province Leader');
    }
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return fail(res, 400, 'User with this email already exists');
  }
  if (await User.exists({ phoneNumber: phoneNumber.trim() })) {
    return fail(res, 400, 'User with this phone number already exists');
  }

  const newLeader = await User.create({
    email: normalizedEmail,
    password,
    fullName,
    phoneNumber,
    role,
    assignedLocationId: role === 'Country Leader' ? null : assignedLocationId,
    supervisorId: req.user._id
  });

  const jurisdiction = role === 'Country Leader' ? null : getLocationByCode(assignedLocationId);
  queueTemplatedEmail(newLeader.email, 'leaderWelcome', newLeader.preferredLanguage, {
    fullName: newLeader.fullName,
    role,
    jurisdictionName: jurisdiction?.name ?? null,
    jurisdictionLevel: jurisdiction?.level ?? null,
    createdBy: req.user.fullName,
  });

  res.status(201).json({
    status: 'success',
    message: 'Leader created successfully',
    data: { leader: newLeader.toSafeObject() }
  });
};

/**
 * User login
 */
export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
    return fail(res, 400, 'Please provide email and password');
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    return fail(res, 401, 'Invalid email or password');
  }

  if (user.isActive === false) {
    return fail(res, 403, 'Account deactivated');
  }

  res.status(200).json({
    status: 'success',
    message: 'Login successful',
    data: {
      user: user.toSafeObject(),
      token: generateToken(user)
    }
  });
};

/**
 * Citizen registration
 */
export const register = async (req, res) => {
  const { email, password, fullName, phoneNumber } = req.body;

  if (![email, password, fullName, phoneNumber].every(isNonEmptyString)) {
    return fail(res, 400, 'All fields are required: email, password, fullName, phoneNumber');
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (await User.exists({ email: normalizedEmail })) {
    return fail(res, 400, 'User with this email already exists');
  }
  if (await User.exists({ phoneNumber: phoneNumber.trim() })) {
    return fail(res, 400, 'User with this phone number already exists');
  }

  const newUser = await User.create({
    email: normalizedEmail,
    password,
    fullName,
    phoneNumber,
    role: 'Citizen',
    assignedLocationId: null,
    supervisorId: null
  });

  res.status(201).json({
    status: 'success',
    message: 'Registration successful',
    data: {
      user: newUser.toSafeObject(),
      token: generateToken(newUser)
    }
  });
};

/**
 * Get current user profile
 */
export const getProfile = async (req, res) => {
  const user = await User.findById(req.user.id).populate('supervisorId', 'fullName email role');

  if (!user) return fail(res, 404, 'User not found');

  res.status(200).json({
    status: 'success',
    data: { user: user.toSafeObject() }
  });
};

/**
 * Update user profile (whitelisted fields only)
 */
export const updateProfile = async (req, res) => {
  const { fullName, phoneNumber, currentPassword, newPassword, defaultLocation, preferredLanguage } = req.body;

  const user = await User.findById(req.user.id).select('+password');
  if (!user) return fail(res, 404, 'User not found');

  if (fullName !== undefined) {
    if (!isNonEmptyString(fullName)) return fail(res, 400, 'Full name must be a non-empty string');
    user.fullName = fullName;
  }

  if (phoneNumber !== undefined) {
    if (!isNonEmptyString(phoneNumber)) return fail(res, 400, 'Phone number must be a non-empty string');
    const existingUser = await User.findOne({ phoneNumber: phoneNumber.trim(), _id: { $ne: req.user.id } });
    if (existingUser) return fail(res, 400, 'Phone number already in use by another user');
    user.phoneNumber = phoneNumber;
  }

  if (preferredLanguage !== undefined) {
    if (!['en', 'rw'].includes(preferredLanguage)) {
      return fail(res, 400, "preferredLanguage must be 'en' or 'rw'");
    }
    user.preferredLanguage = preferredLanguage;
  }

  if (defaultLocation !== undefined) {
    const { value, error } = normalizeDefaultLocation(defaultLocation);
    if (error) return fail(res, 400, error);
    user.defaultLocation = value;
  }

  if (newPassword) {
    if (typeof newPassword !== 'string') return fail(res, 400, 'New password must be a string');
    if (!currentPassword || typeof currentPassword !== 'string') {
      return fail(res, 400, 'Current password is required to set a new password');
    }
    if (!(await user.comparePassword(currentPassword))) {
      return fail(res, 401, 'Current password is incorrect');
    }
    user.password = newPassword;
  }

  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'Profile updated successfully',
    data: { user: user.toSafeObject() }
  });
};
