/**
 * Issue Routes
 * 
 * Defines all issue management endpoints
 */

import express from 'express';
import {
  createIssue,
  getIssues,
  getIssueById,
  addNote,
  updateStatus,
  reEscalateIssue
} from '../controllers/issueController.js';
import { protect, applyJurisdictionalFilter } from '../middleware/authMiddleware.js';
import { uploadSingle, handleUploadError } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.post('/', protect, uploadSingle, handleUploadError, createIssue);
router.get('/', protect, applyJurisdictionalFilter, getIssues);
router.get('/:id', protect, getIssueById);
router.post('/:id/notes', protect, addNote);
router.put('/:id/status', protect, updateStatus);
router.post('/:id/re-escalate', protect, reEscalateIssue);

export default router;
