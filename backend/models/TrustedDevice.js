const mongoose = require('mongoose');

const trustedDeviceSchema = new mongoose.Schema(
  {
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
    deviceName: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: String,
      enum: ['windows', 'macos', 'linux', 'browser_webauthn'],
      default: 'browser_webauthn',
    },
    deviceFingerprint: {
      type: String,
      required: true,
    },
    publicKeyFingerprint: {
      type: String,
      default: '',
    },
    enrollmentType: {
      type: String,
      enum: ['web_passkey', 'desktop_agent_planned'],
      default: 'web_passkey',
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'revoked'],
      default: 'active',
      index: true,
    },
    postureSummary: {
      diskEncryptionVerified: { type: Boolean, default: false },
      agentConnected: { type: Boolean, default: false },
      note: {
        type: String,
        default: 'Browser WebAuthn trust; native TPM attestation requires Desktop Agent.',
      },
    },
    lastAttestedAt: {
      type: Date,
      default: Date.now,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

trustedDeviceSchema.index({ userId: 1, deviceFingerprint: 1 });

module.exports = mongoose.model('TrustedDevice', trustedDeviceSchema);
