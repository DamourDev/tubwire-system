/**
 * Authentication Controller
 * 
 * Handles authentication and user management operations
 */

import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Generate JWT token with user credentials
 */
const generateToken = (user) => {
  return jwt.sign(
    { 
      id: user._id,
      role: user.role,
      assignedLocationId: user.assignedLocationId
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
};

/**
 * Admin-only endpoint to create system leaders
 */
export const createLeader = async (req, res) => {
  try {
    const {
      email,
      password,
      fullName,
      phoneNumber,
      role,
      assignedLocationId,
      adminId
    } = req.body;

    if (!email || !password || !fullName || !phoneNumber || !role || !adminId) {
      return res.status(400).json({
        status: 'error',
        message: 'All fields are required: email, password, fullName, phoneNumber, role, adminId'
      });
    }

    const admin = await User.findById(adminId);
    
    if (!admin) {
      return res.status(404).json({
        status: 'error',
        message: 'Admin user not found'
      });
    }

    if (admin.role !== 'Admin') {
      return res.status(403).json({
        status: 'error',
        message: 'Only Admin users can create leaders'
      });
    }

    const validLeaderRoles = [
      'Country Leader',
      'Province Leader',
      'District Leader',
      'Sector Leader',
      'Cell Leader'
    ];

    if (!validLeaderRoles.includes(role)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid role. Must be one of: ${validLeaderRoles.join(', ')}`
      });
    }

    if (role === 'Country Leader' && assignedLocationId !== null) {
      return res.status(400).json({
        status: 'error',
        message: 'Country Leader should not have an assignedLocationId (should be null)'
      });
    }

    if (role === 'Province Leader' && (!assignedLocationId || assignedLocationId.includes('-'))) {
      return res.status(400).json({
        status: 'error',
        message: 'Province Leader must have a valid province code (e.g., "01")'
      });
    }

    const existingUserByEmail = await User.findOne({ email });
    if (existingUserByEmail) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this email already exists'
      });
    }

    const existingUserByPhone = await User.findOne({ phoneNumber });
    if (existingUserByPhone) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this phone number already exists'
      });
    }

    const newLeader = await User.create({
      email,
      password,
      fullName,
      phoneNumber,
      role,
      assignedLocationId: assignedLocationId || null,
      supervisorId: admin._id
    });

    const leaderData = newLeader.toSafeObject();
    const token = generateToken(newLeader);

    res.status(201).json({
      status: 'success',
      message: 'Leader created successfully',
      data: {
        leader: leaderData,
        token
      }
    });

  } catch (error) {
    console.error('Error creating leader:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create leader',
      error: error.message
    });
  }
};

/**
 * User login
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user);
    const userData = user.toSafeObject();

    res.status(200).json({
      status: 'success',
      message: 'Login successful',
      data: {
        user: userData,
        token
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Login failed',
      error: error.message
    });
  }
};

/**
 * Citizen registration
 */
export const register = async (req, res) => {
  try {
    const { email, password, fullName, phoneNumber } = req.body;

    if (!email || !password || !fullName || !phoneNumber) {
      return res.status(400).json({
        status: 'error',
        message: 'All fields are required: email, password, fullName, phoneNumber'
      });
    }

    const existingUserByEmail = await User.findOne({ email });
    if (existingUserByEmail) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this email already exists'
      });
    }

    const existingUserByPhone = await User.findOne({ phoneNumber });
    if (existingUserByPhone) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this phone number already exists'
      });
    }

    const newUser = await User.create({
      email,
      password,
      fullName,
      phoneNumber,
      role: 'Citizen',
      assignedLocationId: null,
      supervisorId: null
    });

    const token = generateToken(newUser);
    const userData = newUser.toSafeObject();

    res.status(201).json({
      status: 'success',
      message: 'Registration successful',
      data: {
        user: userData,
        token
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Registration failed',
      error: error.message
    });
  }
};

/**
 * Get current user profile
 */
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('supervisorId', 'fullName email role');

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    const userData = user.toSafeObject();

    res.status(200).json({
      status: 'success',
      data: {
        user: userData
      }
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch profile',
      error: error.message
    });
  }
};

/**
 * Update user profile
 */
export const updateProfile = async (req, res) => {
  try {
    const { fullName, phoneNumber, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id).select('+password');

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }

    if (fullName) {
      user.fullName = fullName;
    }

    if (phoneNumber) {
      const existingUser = await User.findOne({ 
        phoneNumber, 
        _id: { $ne: req.user.id } 
      });

      if (existingUser) {
        return res.status(400).json({
          status: 'error',
          message: 'Phone number already in use by another user'
        });
      }

      user.phoneNumber = phoneNumber;
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          status: 'error',
          message: 'Current password is required to set a new password'
        });
      }

      const isPasswordValid = await user.comparePassword(currentPassword);

      if (!isPasswordValid) {
        return res.status(401).json({
          status: 'error',
          message: 'Current password is incorrect'
        });
      }

      user.password = newPassword;
    }

    await user.save();

    const userData = user.toSafeObject();

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully',
      data: {
        user: userData
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update profile',
      error: error.message
    });
  }
};
