const mongoose = require('mongoose');

const signingRequestSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    signerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    certificateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Certificate',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'signed', 'declined', 'revoked'],
      default: 'pending',
    },
    documentHashAtSigning: {
      type: String,
      default: '',
    },
    signatureBase64: {
      type: String,
      default: '',
    },
    algorithm: {
      type: String,
      default: 'Ed25519',
    },
    signedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SigningRequest', signingRequestSchema);
