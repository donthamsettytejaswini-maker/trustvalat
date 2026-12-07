const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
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
    serialNumber: {
      type: String,
      required: true,
      unique: true,
    },
    commonName: {
      type: String,
      required: true,
      trim: true,
    },
    algorithm: {
      type: String,
      enum: ['Ed25519', 'RSA-2048-SHA256'],
      default: 'Ed25519',
    },
    publicKeyPem: {
      type: String,
      required: true,
    },
    encryptedPrivateKeyPem: {
      type: String,
      required: true,
      select: false,
    },
    fingerprintSha256: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Certificate', certificateSchema);
