const mongoose = require('mongoose');

const backupRecordSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    backupId: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      enum: ['manual', 'scheduled'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['completed', 'verified', 'failed', 'restored'],
      default: 'completed',
    },
    storageFile: {
      type: String,
      required: true,
    },
    checksumSha256: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
    },
    encrypted: {
      type: Boolean,
      default: true,
    },
    recordCounts: {
      users: { type: Number, default: 0 },
      documents: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      auditLogs: { type: Number, default: 0 },
    },
    retentionDays: {
      type: Number,
      default: 90,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    restoredAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BackupRecord', backupRecordSchema);
