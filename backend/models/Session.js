const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      select: false,
    },
    csrfToken: {
      type: String,
      required: true,
    },
    mfaVerified: {
      type: Boolean,
      default: false,
    },
    mfaMethodUsed: {
      type: String,
      default: 'none',
    },
    privilegedUntil: {
      type: Date,
      default: null,
    },
    trustedDeviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TrustedDevice',
      default: null,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
    rememberMe: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: '',
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

sessionSchema.index({ userId: 1, revokedAt: 1 });

module.exports = mongoose.model('Session', sessionSchema);
