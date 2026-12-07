const mongoose = require('mongoose');

const mfaDeviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['totp', 'webauthn', 'desktop_agent', 'mobile_biometric'],
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'revoked'],
      default: 'pending',
    },
    // Encrypted TOTP secret (AES-256-GCM)
    encryptedSecret: {
      type: String,
      default: null,
      select: false,
    },
    // WebAuthn / FIDO2 credential fields
    credentialId: {
      type: String,
      default: null,
    },
    publicKey: {
      type: String,
      default: null,
    },
    counter: {
      type: Number,
      default: 0,
    },
    transports: {
      type: [String],
      default: [],
    },
    // Companion app / device metadata
    deviceFingerprint: {
      type: String,
      default: null,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

mfaDeviceSchema.index({ userId: 1, type: 1, status: 1 });
mfaDeviceSchema.index({ credentialId: 1 }, { sparse: true });

module.exports = mongoose.model('MFADevice', mfaDeviceSchema);
