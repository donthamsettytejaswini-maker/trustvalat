const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    mobile: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['SUPER_ADMIN', 'ADMIN', 'USER'],
      default: 'USER',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'locked'],
      default: 'active',
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    groups: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
      },
    ],
    assignedCapabilities: [
      {
        type: String,
        trim: true,
      },
    ],
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    mfaRequired: {
      type: Boolean,
      default: false,
    },
    preferredMfaMethod: {
      type: String,
      enum: ['none', 'totp', 'webauthn', 'desktop_agent', 'mobile_biometric'],
      default: 'none',
    },
    allowedMfaMethods: [
      {
        type: String,
        enum: ['totp', 'webauthn', 'desktop_agent', 'mobile_biometric'],
      },
    ],
    recoveryCodesHash: {
      type: [String],
      default: [],
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    passwordUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

userSchema.index({ organizationId: 1, role: 1 });

module.exports = mongoose.model('User', userSchema);
