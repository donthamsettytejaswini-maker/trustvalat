const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    extension: {
      type: String,
      required: true,
      lowercase: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    checksumSha256: {
      type: String,
      required: true,
    },
    classification: {
      type: String,
      enum: ['Public', 'Internal', 'Confidential', 'Highly Confidential'],
      default: 'Internal',
      index: true,
    },
    status: {
      type: String,
      enum: ['Draft', 'Final', 'Shared', 'Expired', 'Revoked'],
      default: 'Final',
      index: true,
    },
    isPrivate: {
      type: Boolean,
      default: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    version: {
      type: Number,
      default: 1,
    },
    isSigned: {
      type: Boolean,
      default: false,
    },
    lastViewedAt: {
      type: Date,
      default: null,
    },
    lastDownloadedAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

documentSchema.index({ organizationId: 1, ownerId: 1, isDeleted: 1 });
documentSchema.index({ title: 'text', originalName: 'text', description: 'text' });

module.exports = mongoose.model('Document', documentSchema);
