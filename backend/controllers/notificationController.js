/**
 * Notification Controller
 *
 * GET    /api/notifications          — list all notifications for logged-in user
 * PATCH  /api/notifications/read-all — mark all as read
 * PATCH  /api/notifications/:id/read — mark single notification as read
 * DELETE /api/notifications/:id      — delete a single notification
 * DELETE /api/notifications          — clear all notifications for user
 */

import Notification from '../models/Notification.js';

import { emitToUser } from '../utils/socket.js';

/**
 * Helper — create a notification (called internally from other controllers)
 */
export const createNotification = async ({ userId, type, title, message, issueId = null }) => {
  try {
    const notification = await Notification.create({ userId, type, title, message, issueId });
    emitToUser(userId, 'new_notification', notification);
  } catch (err) {
    // Non-fatal — log and continue
    console.error('Failed to create notification:', err.message);
  }
};

/**
 * GET /api/notifications
 * Returns all notifications for the authenticated user, newest first.
 */
export const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      status: 'success',
      results: notifications.length,
      data: { notifications },
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to fetch notifications' });
  }
};

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications as read for the authenticated user.
 */
export const markAllRead = async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
    res.status(200).json({ status: 'success', message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to mark notifications as read' });
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read.
 */
export const markOneRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ status: 'error', message: 'Notification not found' });
    }

    res.status(200).json({ status: 'success', data: { notification } });
  } catch (error) {
    console.error('Mark one read error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to mark notification as read' });
  }
};

/**
 * DELETE /api/notifications/:id
 * Delete a single notification (must belong to the logged-in user).
 */
export const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({ status: 'error', message: 'Notification not found' });
    }

    res.status(200).json({ status: 'success', message: 'Notification deleted' });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to delete notification' });
  }
};

/**
 * DELETE /api/notifications
 * Clear ALL notifications for the authenticated user.
 */
export const clearAllNotifications = async (req, res) => {
  try {
    await Notification.deleteMany({ userId: req.user._id });
    res.status(200).json({ status: 'success', message: 'All notifications cleared' });
  } catch (error) {
    console.error('Clear all notifications error:', error);
    res.status(500).json({ status: 'error', message: 'Failed to clear notifications' });
  }
};
