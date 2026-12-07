const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    domain: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    industry: {
      type: String,
      trim: true,
      default: 'Enterprise Security',
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    departments: [
      {
        name: { type: String, required: true, trim: true },
        code: { type: String, trim: true, default: '' },
        headEmail: { type: String, trim: true, default: '' },
      },
    ],
    accessPolicies: {
      requireMfaForAllUsers: { type: Boolean, default: false },
      allowExternalSharing: { type: Boolean, default: false },
      defaultClassification: {
        type: String,
        enum: ['Public', 'Internal', 'Confidential', 'Highly Confidential'],
        default: 'Internal',
      },
      requireApprovalForConfidentialShare: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);
