/**
 * Issue Model
 * 
 * Defines the issue schema for the TUBWIRE system.
 * Tracks community issues with geographic location, status, notes timeline,
 * and associated media (images/videos).
 */

import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema({
  authorName: {
    type: String,
    required: true,
    trim: true
  },
  
  authorRole: {
    type: String,
    required: true,
    trim: true
  },
  
  textNote: {
    type: String,
    required: true,
    trim: true
  },
  
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true
    },
    
    category: {
      type: String,
      required: [true, 'Issue category is required'],
      enum: {
        values: ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'],
        message: '{VALUE} is not a valid category'
      }
    },
    
    targetJurisdictionLevel: {
      type: String,
      required: [true, 'Target jurisdiction level is required'],
      trim: true,
    },
    
    locationPath: {
      type: [String],
      required: true,
    },
    
    status: {
      type: String,
      enum: {
        values: ['Pending', 'In Progress', 'Reported to Higher Level', 'Solved'],
        message: '{VALUE} is not a valid status'
      },
      default: 'Pending'
    },
    
    notes: {
      type: [noteSchema],
      default: []
    },
    
    mediaUrl: {
      type: String,
      default: null,
      trim: true,
    },

    mediaUrls: {
      type: [String],
      default: [],
    },
    
    mediaType: {
      type: String,
      enum: {
        values: ['image', 'video', null],
        message: '{VALUE} is not a valid media type'
      },
      default: null
    },
    
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Citizen ID is required'],
    }
  },
  {
    timestamps: true
  }
);

/**
 * Instance method to add a note to the issue timeline
 */
issueSchema.methods.addNote = async function (authorName, authorRole, textNote) {
  this.notes.push({
    authorName,
    authorRole,
    textNote,
    timestamp: new Date()
  });
  
  return await this.save();
};

/**
 * Instance method to update issue status
 */
issueSchema.methods.updateStatus = async function (newStatus, authorName, authorRole, note = null) {
  const oldStatus = this.status;
  this.status = newStatus;
  
  const statusNote = note 
    ? `Status changed from "${oldStatus}" to "${newStatus}". Note: ${note}`
    : `Status changed from "${oldStatus}" to "${newStatus}"`;
  
  this.notes.push({
    authorName,
    authorRole,
    textNote: statusNote,
    timestamp: new Date()
  });
  
  return await this.save();
};

/**
 * Static method to find issues by location code
 */
issueSchema.statics.findByLocation = function (locationCode) {
  return this.find({ targetJurisdictionLevel: locationCode });
};

/**
 * Static method to find issues by category
 */
issueSchema.statics.findByCategory = function (category) {
  return this.find({ category });
};

/**
 * Static method to find issues by status
 */
issueSchema.statics.findByStatus = function (status) {
  return this.find({ status });
};

issueSchema.index({ citizenId: 1 });
issueSchema.index({ targetJurisdictionLevel: 1 });
issueSchema.index({ status: 1 });
issueSchema.index({ category: 1 });
issueSchema.index({ createdAt: -1 });
issueSchema.index({ locationPath: 1 });

const Issue = mongoose.model('Issue', issueSchema);

export default Issue;
