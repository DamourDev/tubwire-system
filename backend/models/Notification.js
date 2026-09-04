/**
 * Notification Model
 *
 * Stores in-app notifications for each user.
 * Created automatically when issues are updated (status change, new note, escalation).
 */

import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },

    type: {
      type: String,
      enum: {
        values: ['status_update', 'new_note', 'escalation', 'system'],
        message: '{VALUE} is not a valid notification type',
      },
      required: true,
    },

    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: 200,
    },

    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
    },

    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      default: null,
    },

    read: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient per-user queries
notificationSchema.index({ userId: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
