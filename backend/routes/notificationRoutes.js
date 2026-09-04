/**
 * Notification Routes
 *
 * All routes require authentication (protect middleware).
 *
 * GET    /api/notifications           → list user's notifications
 * PATCH  /api/notifications/read-all  → mark all as read
 * PATCH  /api/notifications/:id/read  → mark single as read
 * DELETE /api/notifications           → clear all
 * DELETE /api/notifications/:id       → delete single
 */

import express from 'express';
import {
  getNotifications,
  markAllRead,
  markOneRead,
  deleteNotification,
  clearAllNotifications,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All notification routes require a valid JWT
router.use(protect);

router.get('/', getNotifications);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markOneRead);
router.delete('/', clearAllNotifications);
router.delete('/:id', deleteNotification);

export default router;
