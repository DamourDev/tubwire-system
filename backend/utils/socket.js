/**
 * Socket.io setup and helper functions
 */

import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { originCallback } from './origins.js';

let io;
// Map user IDs to their active socket IDs
const userSockets = new Map();

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: originCallback,
      methods: ['GET', 'POST']
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication error'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user || user.isActive === false) return next(new Error('User not found'));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    console.log(`Socket connected: ${socket.id} for user ${userId}`);

    // Store socket ID for this user
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket.id);

    // If user is a leader, join a room for their location
    if (socket.user.role !== 'Citizen' && socket.user.assignedLocationId) {
      socket.join(`location_${socket.user.assignedLocationId}`);
    }

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
      const userSet = userSockets.get(userId);
      if (userSet) {
        userSet.delete(socket.id);
        if (userSet.size === 0) {
          userSockets.delete(userId);
        }
      }
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

export const emitToUser = (userId, event, data) => {
  if (!io) return;
  const userSet = userSockets.get(userId.toString());
  if (userSet) {
    userSet.forEach(socketId => {
      io.to(socketId).emit(event, data);
    });
  }
};

export const emitToLocation = (locationId, event, data) => {
  if (!io) return;
  io.to(`location_${locationId}`).emit(event, data);
};
