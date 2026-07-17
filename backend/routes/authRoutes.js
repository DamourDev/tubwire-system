/**
 * Authentication Routes
 * 
 * Defines all authentication and user management endpoints
 */

import express from 'express';
import {
  createLeader,
  login,
  register,
  getProfile,
  updateProfile
} from '../controllers/authController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/admin/create-leader', createLeader);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);

export default router;
