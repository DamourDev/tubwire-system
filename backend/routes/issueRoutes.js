/**
 * Issue Routes
 *
 * Defines all issue management endpoints. Per-issue access checks live in the
 * controller (utils/accessPolicy.js); routes only gate on authentication and role.
 */

import express from 'express';
import {
  createIssue,
  getIssues,
  getIssueNotes,
  getIssueById,
  addNote,
  updateStatus,
  reEscalateIssue,
  confirmIssue,
  escalateIssue,
  getStats,
  getPublicStats,
  assignIssue,
  getNearbyOpen,
  toggleUpvote,
  exportIssuesCsv,
} from '../controllers/issueController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  uploadArray,
  uploadResolutionMedia,
  handleUploadError,
} from '../middleware/uploadMiddleware.js';
import { LEADER_ROLES } from '../utils/accessPolicy.js';

const router = express.Router();

// Public stats (no auth needed — for landing page)
router.get('/public-stats', getPublicStats);

// Stats must be before /:id to avoid being swallowed by the param route
router.get('/stats', protect, getStats);

// Fixed paths must be registered before /:id
router.get('/nearby-open', protect, getNearbyOpen);
router.get('/export.csv', protect, authorize('Admin', ...LEADER_ROLES), exportIssuesCsv);

router.post('/', protect, authorize('Citizen'), uploadArray, handleUploadError, createIssue);
router.get('/', protect, getIssues);
router.get('/:id/notes', protect, getIssueNotes);
router.get('/:id', protect, getIssueById);
router.post('/:id/notes', protect, addNote);
router.put(
  '/:id/status',
  protect,
  authorize(...LEADER_ROLES),
  uploadResolutionMedia,
  handleUploadError,
  updateStatus
);
router.post('/:id/re-escalate', protect, authorize('Citizen'), reEscalateIssue);
router.post('/:id/confirm', protect, authorize('Citizen'), confirmIssue);
router.patch(
  '/:id/assign',
  protect,
  authorize('Province Leader', 'District Leader', 'Sector Leader', 'Cell Leader'),
  assignIssue
);
router.post('/:id/upvote', protect, authorize('Citizen'), toggleUpvote);
router.post('/:id/escalate', protect, authorize(...LEADER_ROLES), escalateIssue);

export default router;
