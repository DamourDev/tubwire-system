/**
 * User Model
 * 
 * Defines the user schema for the TUBWIRE system.
 * Supports multiple roles: Citizen, Admin, and various Leader levels.
 * Includes automatic password hashing and hierarchical supervisor relationships.
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email address'
      ]
    },
    
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters']
    },
    
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true
    },
    
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true
    },
    
    role: {
      type: String,
      enum: [
        'Citizen',
        'Admin',
        'Country Leader',
        'Province Leader',
        'District Leader',
        'Sector Leader',
        'Cell Leader'
      ],
      default: 'Citizen'
    },
    
    assignedLocationId: {
      type: String,
      default: null,
      trim: true,
    },
    
    supervisorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true
    },

    preferredLanguage: {
      type: String,
      enum: ['en', 'rw'],
      default: 'en'
    },

    defaultLocation: {
      province: { type: String, default: null },
      district: { type: String, default: null },
      sector: { type: String, default: null },
      cell: { type: String, default: null },
      village: { type: String, default: null }
    }
  },
  {
    timestamps: true
  }
);

/**
 * Pre-save middleware to hash password before saving to database
 */
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Instance method to compare entered password with hashed password
 */
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

/**
 * Instance method to get user data without sensitive information
 */
userSchema.methods.toSafeObject = function () {
  const userObject = this.toObject();
  delete userObject.password;
  return userObject;
};

userSchema.index({ role: 1 });
userSchema.index({ assignedLocationId: 1 });
userSchema.index({ supervisorId: 1 });

const User = mongoose.model('User', userSchema);

export default User;
