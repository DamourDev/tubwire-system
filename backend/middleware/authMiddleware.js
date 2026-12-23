/**
 * Authentication Middleware
 * 
 * Protects routes by verifying JWT tokens and enforcing jurisdictional boundaries
 */

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { buildIssueQueryFilter } from '../utils/accessPolicy.js';

/**
 * Protect routes - Verify JWT token
 */
export const protect = async (req, res, next) => {
  try {
    const match = /^Bearer\s+(\S+)$/.exec(req.headers.authorization || '');
    const token = match ? match[1] : null;

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Not authorized. Please login to access this resource.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'User not found. Token is invalid.'
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        status: 'error',
        message: 'Account deactivated'
      });
    }

    req.user = user;
    next();

  } catch (error) {

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token. Please login again.'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Token expired. Please login again.'
      });
    }

    console.error('Auth middleware error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Authentication failed'
    });
  }
};

/**
 * Authorize specific roles
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        message: 'Not authenticated'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: `Role '${req.user.role}' is not authorized to access this resource`
      });
    }

    next();
  };
};

/**
 * Admin only middleware
 */
export const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'error',
      message: 'Not authenticated'
    });
  }

  if (req.user.role !== 'Admin') {
    return res.status(403).json({
      status: 'error',
      message: 'Access denied. Admin privileges required.'
    });
  }

  next();
};

/**
 * Leader only middleware
 */
export const leaderOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'error',
      message: 'Not authenticated'
    });
  }

  const leaderRoles = [
    'Admin',
    'Country Leader',
    'Province Leader',
    'District Leader',
    'Sector Leader',
    'Cell Leader'
  ];

  if (!leaderRoles.includes(req.user.role)) {
    return res.status(403).json({
      status: 'error',
      message: 'Access denied. Leader privileges required.'
    });
  }

  next();
};

/**
 * Expose the user's visibility filter as req.jurisdictionFilter.
 * Per-issue checks live in utils/accessPolicy.js.
 */
export const applyJurisdictionalFilter = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'error',
      message: 'Not authenticated'
    });
  }

  req.jurisdictionFilter = buildIssueQueryFilter(req.user);
  next();
};
