/**
 * Issue notification helpers.
 *
 * Everything here is best-effort: callers should not await it inside a request
 * (use `void notifyUsers(...)`); failures are logged, never thrown.
 */

import User from '../models/User.js';
import { createNotification } from '../controllers/notificationController.js';
import { buildEmailHtml, queueEmail } from './emailService.js';
import { ROLE_BY_DEPTH, locationDepth } from './accessPolicy.js';

/**
 * Active leaders responsible for the tier identified by a location code.
 */
export const findTierLeaders = async (code) => {
  const role = ROLE_BY_DEPTH[locationDepth(code)];
  if (!role) return [];
  return User.find({ role, assignedLocationId: code, isActive: { $ne: false } }).select(
    'email fullName role'
  );
};

/**
 * In-app notification + email for each user. Never throws.
 */
export const notifyUsers = async (
  users,
  { type, title, message, issueId, emailSubject, email }
) => {
  try {
    const html = email ? buildEmailHtml(email) : null;
    await Promise.allSettled(
      users.map(async (user) => {
        await createNotification({ userId: user._id, type, title, message, issueId });
        if (html && user.email) queueEmail(user.email, emailSubject || title, html);
      })
    );
  } catch (err) {
    console.error('notifyUsers failed:', err.message);
  }
};

/**
 * Notify the leaders at a tier (resolved from its code).
 */
export const notifyTierLeaders = async (code, payload) => {
  try {
    const leaders = await findTierLeaders(code);
    if (leaders.length) await notifyUsers(leaders, payload);
  } catch (err) {
    console.error('notifyTierLeaders failed:', err.message);
  }
};
