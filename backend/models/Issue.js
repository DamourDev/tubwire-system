/**
 * Issue Model
 *
 * Community issue with geographic location, status lifecycle, notes timeline,
 * and associated media (images/videos).
 *
 * Location codes are dash-separated strings (`01`, `01-01-01`, ...). `locationPath`
 * holds the chain from Province down; `targetJurisdictionLevel` is the code the issue
 * is currently addressed to and `targetDepth` (1=Province .. 5=Village) is derived from it.
 */

import mongoose from 'mongoose';

export const ISSUE_STATUSES = ['Pending', 'In Progress', 'Reported to Higher Level', 'Solved', 'Archived'];
export const ISSUE_CATEGORIES = ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'];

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

  authorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  textNote: {
    type: String,
    required: true,
    trim: true
  },

  kind: {
    type: String,
    enum: ['comment', 'system', 'resolution', 'escalation'],
    default: 'comment'
  },

  reasonCode: {
    type: String,
    default: null
  },

  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const coordinatesSchema = new mongoose.Schema({
  lat: { type: Number, min: -90, max: 90 },
  lng: { type: Number, min: -180, max: 180 }
}, { _id: false });

const issueSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },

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
        values: ISSUE_CATEGORIES,
        message: '{VALUE} is not a valid category'
      }
    },

    targetJurisdictionLevel: {
      type: String,
      required: [true, 'Target jurisdiction level is required'],
      trim: true,
    },

    targetDepth: {
      type: Number,
      min: 1,
      max: 5,
      index: true
    },

    locationPath: {
      type: [String],
      required: true,
    },

    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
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
    },

    isAnonymous: {
      type: Boolean,
      default: false
    },

    coordinates: {
      type: coordinatesSchema,
      default: null
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },

    upvotes: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: []
    },

    upvoteCount: {
      type: Number,
      default: 0
    },

    citizenConfirmedAt: {
      type: Date,
      default: null
    },

    reEscalationCount: {
      type: Number,
      default: 0
    },

    satisfactionRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },

    resolutionNote: {
      type: String,
      default: null,
      maxlength: 2000
    },

    resolutionMediaUrls: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

// Derive targetDepth from the target code when it was not set explicitly.
issueSchema.pre('validate', function () {
  if (this.targetJurisdictionLevel && (this.targetDepth === undefined || this.targetDepth === null)) {
    this.targetDepth = this.targetJurisdictionLevel.split('-').length;
  }
});

/**
 * Static method to find issues whose current target is the given location code
 */
issueSchema.statics.findByTargetCode = function (locationCode) {
  return this.find({ targetJurisdictionLevel: locationCode });
};

issueSchema.statics.findByCategory = function (category) {
  return this.find({ category });
};

issueSchema.statics.findByStatus = function (status) {
  return this.find({ status });
};

issueSchema.index({ citizenId: 1 });
issueSchema.index({ targetJurisdictionLevel: 1 });
issueSchema.index({ status: 1 });
issueSchema.index({ category: 1 });
issueSchema.index({ createdAt: -1 });
issueSchema.index({ locationPath: 1 });
issueSchema.index({ locationPath: 1, targetDepth: 1, status: 1 });
issueSchema.index({ category: 1, status: 1, isAnonymous: 1 });

const Issue = mongoose.model('Issue', issueSchema);

export default Issue;
