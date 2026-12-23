/**
 * User Routes
 *
 * Leader provisioning, subordinate management and the Admin directory.
 * Mounted at /api/users. (Admin-created leaders still use /api/auth/admin/create-leader.)
 */

import express from 'express';
import {
  createSubordinate,
  listSubordinates,
  getDirectory,
  getBootstrapStatus,
  setUserStatus,
  setSubordinateStatus,
} from '../controllers/userController.js';
import { protect, authorize, adminOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

const PARENT_LEADERS = ['Province Leader', 'District Leader', 'Sector Leader'];

router.post('/subordinates', protect, authorize(...PARENT_LEADERS), createSubordinate);
router.get(
  '/subordinates',
  protect,
  authorize('Admin', 'Country Leader', ...PARENT_LEADERS, 'Cell Leader'),
  listSubordinates
);
router.patch('/subordinates/:id/status', protect, authorize(...PARENT_LEADERS), setSubordinateStatus);

router.get('/admin/directory', protect, adminOnly, getDirectory);
router.get('/admin/bootstrap-status', protect, adminOnly, getBootstrapStatus);
router.patch('/admin/:id/status', protect, adminOnly, setUserStatus);

export default router;
