const mongoose = require('mongoose');

const securityPolicySchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
    },
    authentication: {
      minPasswordLength: { type: Number, default: 10, min: 8, max: 64 },
      requireUppercase: { type: Boolean, default: true },
      requireNumbers: { type: Boolean, default: true },
      requireSpecialChars: { type: Boolean, default: true },
      requireMfaForSuperAdmin: { type: Boolean, default: true },
      requireMfaForAdmin: { type: Boolean, default: false },
      requireMfaForUser: { type: Boolean, default: false },
      sessionDurationMinutes: { type: Number, default: 480, min: 15, max: 1440 },
      privilegedStepUpMinutes: { type: Number, default: 15, min: 5, max: 60 },
      maxFailedLoginAttempts: { type: Number, default: 5, min: 3, max: 20 },
      lockoutDurationMinutes: { type: Number, default: 15, min: 1, max: 120 },
      recoveryCodesCount: { type: Number, default: 8, min: 4, max: 16 },
    },
    documentPolicy: {
      allowedExtensions: {
        type: [String],
        default: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg'],
      },
      maxUploadSizeMb: { type: Number, default: 25, min: 1, max: 100 },
      defaultClassification: {
        type: String,
        enum: ['Public', 'Internal', 'Confidential', 'Highly Confidential'],
        default: 'Internal',
      },
      allowPreviewForHighlyConfidential: { type: Boolean, default: true },
      allowDownloadByDefault: { type: Boolean, default: false },
      retentionDays: { type: Number, default: 365, min: 30, max: 3650 },
      requireApprovalForExternalOrHighClass: { type: Boolean, default: false },
    },
    dlpPolicy: {
      requireTrustedDeviceForSuperAdmin: { type: Boolean, default: false },
      restrictDownloadForHighlyConfidential: { type: Boolean, default: true },
      watermarkPreviews: { type: Boolean, default: true },
      blockBrowserPrintHint: { type: Boolean, default: true },
      blockBrowserClipboardHint: { type: Boolean, default: false },
      desktopAgentMinimumVersion: { type: String, default: '1.0.0' },
    },
    facePolicy: {
      enabled: { type: Boolean, default: false },
      requireLivenessCheck: { type: Boolean, default: true },
      requireCompanionMobileApp: { type: Boolean, default: true },
      allowFallbackToTotpOrPasskey: { type: Boolean, default: true },
    },
    adminCapabilities: {
      adminsCanCreateUsers: { type: Boolean, default: true },
      adminsCanSuspendUsers: { type: Boolean, default: true },
      adminsCanApproveShares: { type: Boolean, default: true },
      adminsCanViewScopedAuditLogs: { type: Boolean, default: true },
      adminsCanPromoteAdmins: { type: Boolean, default: false },
    },
    ipBindingPolicy: {
      enabled: { type: Boolean, default: false },
      allowedIpRanges: {
        type: [String],
        default: ['127.0.0.1/32', '::1/128'],
      },
      enforceForSuperAdminOnly: { type: Boolean, default: true },
    },
    signingPrintLayout: {
      includeWatermark: { type: Boolean, default: true },
      includeTimestampFooter: { type: Boolean, default: true },
      includeSignerCertificateId: { type: Boolean, default: true },
      paperSize: { type: String, enum: ['A4', 'LETTER'], default: 'A4' },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SecurityPolicy', securityPolicySchema);
