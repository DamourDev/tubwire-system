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
import { createRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

const authLimiterOptions = {
  windowMs: 15 * 60 * 1000,
  max: () => parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || 20,
  message: 'Too many attempts. Please try again in 15 minutes.'
};

router.post('/register', createRateLimiter(authLimiterOptions), register);
router.post('/login', createRateLimiter(authLimiterOptions), login);
router.post('/admin/create-leader', protect, adminOnly, createLeader);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);

export default router;
