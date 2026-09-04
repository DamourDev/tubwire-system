/**
 * Issue Routes
 * 
 * Defines all issue management endpoints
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
  getStats,
  getPublicStats,
} from '../controllers/issueController.js';
import { protect, applyJurisdictionalFilter } from '../middleware/authMiddleware.js';
import { uploadArray, handleUploadError } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Public stats (no auth needed — for landing page)
router.get('/public-stats', getPublicStats);

// Stats must be before /:id to avoid being swallowed by the param route
router.get('/stats', protect, applyJurisdictionalFilter, getStats);

router.post('/', protect, uploadArray, handleUploadError, createIssue);
router.get('/', protect, applyJurisdictionalFilter, getIssues);
router.get('/:id/notes', protect, getIssueNotes);
router.get('/:id', protect, getIssueById);
router.post('/:id/notes', protect, addNote);
router.put('/:id/status', protect, updateStatus);
router.post('/:id/re-escalate', protect, reEscalateIssue);

export default router;
