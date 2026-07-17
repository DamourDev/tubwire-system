/**
 * Authentication Middleware
 * 
 * Protects routes by verifying JWT tokens and enforcing jurisdictional boundaries
 */

import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Protect routes - Verify JWT token
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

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

    req.user = user;
    next();

  } catch (error) {
    console.error('Auth middleware error:', error);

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

    res.status(500).json({
      status: 'error',
      message: 'Authentication failed',
      error: error.message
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
 * Apply jurisdictional filters to database queries
 * This middleware enforces boundary checks based on user role and assigned location
 */
export const applyJurisdictionalFilter = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'error',
      message: 'Not authenticated'
    });
  }

  const { role, assignedLocationId, _id } = req.user;

  req.jurisdictionFilter = {};

  if (role === 'Admin' || role === 'Country Leader') {
    return next();
  }

  if (role === 'Citizen') {
    req.jurisdictionFilter = { citizenId: _id };
    return next();
  }

  if (!assignedLocationId) {
    return res.status(403).json({
      status: 'error',
      message: 'User has no assigned jurisdiction'
    });
  }

  const locationParts = assignedLocationId.split('-');
  const locationLevel = locationParts.length;

  switch (role) {
    case 'Province Leader':
      req.jurisdictionFilter = {
        $expr: {
          $eq: [{ $arrayElemAt: ['$locationPath', 0] }, assignedLocationId]
        }
      };
      break;

    case 'District Leader':
      req.jurisdictionFilter = {
        $expr: {
          $eq: [{ $arrayElemAt: ['$locationPath', 1] }, assignedLocationId]
        }
      };
      break;

    case 'Sector Leader':
      req.jurisdictionFilter = {
        $expr: {
          $eq: [{ $arrayElemAt: ['$locationPath', 2] }, assignedLocationId]
        }
      };
      break;

    case 'Cell Leader':
      req.jurisdictionFilter = {
        $expr: {
          $eq: [{ $arrayElemAt: ['$locationPath', 3] }, assignedLocationId]
        }
      };
      break;

    default:
      return res.status(403).json({
        status: 'error',
        message: 'Invalid user role for jurisdiction filtering'
      });
  }

  next();
};

/**
 * Check if user has permission to access a specific issue
 */
export const canAccessIssue = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        message: 'Not authenticated'
      });
    }

    const { role, assignedLocationId, _id } = req.user;

    if (role === 'Admin' || role === 'Country Leader') {
      return next();
    }

    const issue = req.issue;
    if (!issue) {
      return res.status(404).json({
        status: 'error',
        message: 'Issue not found'
      });
    }

    if (role === 'Citizen') {
      if (issue.citizenId.toString() !== _id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'You can only access your own issues'
        });
      }
      return next();
    }

    if (!assignedLocationId) {
      return res.status(403).json({
        status: 'error',
        message: 'User has no assigned jurisdiction'
      });
    }

    const hasAccess = issue.locationPath.includes(assignedLocationId);

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'This issue is outside your jurisdiction'
      });
    }

    next();

  } catch (error) {
    console.error('Access check error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to verify access permissions',
      error: error.message
    });
  }
};
