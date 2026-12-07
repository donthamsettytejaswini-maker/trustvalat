const Share = require('../models/Share');
const { getOrCreatePolicy } = require('./policyService');

/**
 * Zero-Trust Document Authorization Engine.
 * Verifies every access request in real time against database records:
 * - Organization isolation
 * - Document non-deleted & non-expired state
 * - Ownership OR active, non-expired, non-revoked Share record
 * - DLP classification download restrictions
 */
async function authorizeDocumentAccess({ user, document, action = 'view' }) {
  if (!user || !document) {
    return { allowed: false, reason: 'Missing user or document context' };
  }

  if (document.isDeleted) {
    return { allowed: false, reason: 'Document has been deleted' };
  }

  // Strict organization isolation
  if (String(document.organizationId) !== String(user.organizationId)) {
    return { allowed: false, reason: 'Cross-organization document access denied' };
  }

  const now = new Date();
  if (document.status === 'Revoked') {
    if (String(document.ownerId) !== String(user._id) && user.role !== 'SUPER_ADMIN') {
      return { allowed: false, reason: 'Document status is Revoked' };
    }
  }

  if (document.expiresAt && new Date(document.expiresAt) <= now) {
    if (String(document.ownerId) !== String(user._id) && user.role !== 'SUPER_ADMIN') {
      return { allowed: false, reason: 'Document has expired' };
    }
  }

  const policy = await getOrCreatePolicy(user.organizationId);
  const isOwner = String(document.ownerId) === String(user._id);

  // Owner check
  if (isOwner) {
    if (
      action === 'download' &&
      document.classification === 'Highly Confidential' &&
      policy.dlpPolicy?.restrictDownloadForHighlyConfidential &&
      user.role !== 'SUPER_ADMIN'
    ) {
      // Owners can still view; downloads of Highly Confidential documents can be restricted by org DLP
      return {
        allowed: false,
        reason: 'DLP policy restricts direct download of Highly Confidential documents',
      };
    }
    return {
      allowed: true,
      accessLevel: 'owner',
      canView: true,
      canDownload: true,
      canShare: true,
      canDelete: true,
      watermarkRequired: Boolean(policy.dlpPolicy?.watermarkPreviews),
    };
  }

  // Super Admin within the same organization has security oversight access unless explicitly revoked
  if (user.role === 'SUPER_ADMIN') {
    return {
      allowed: true,
      accessLevel: 'super_admin_oversight',
      canView: true,
      canDownload: true,
      canShare: true,
      canDelete: true,
      watermarkRequired: Boolean(policy.dlpPolicy?.watermarkPreviews),
    };
  }

  // Check active share for recipient (applies to USER and ADMIN equally — Zero-Trust!)
  const activeShare = await Share.findOne({
    documentId: document._id,
    recipientId: user._id,
    organizationId: user.organizationId,
    status: 'active',
  });

  if (!activeShare) {
    // Allow listing/viewing Public docs inside same org if needed, or deny by default for non-Public
    if (document.classification === 'Public' && action === 'view') {
      return {
        allowed: true,
        accessLevel: 'org_public',
        canView: true,
        canDownload: Boolean(policy.documentPolicy?.allowDownloadByDefault),
        canShare: false,
        canDelete: false,
        watermarkRequired: false,
      };
    }
    return {
      allowed: false,
      reason: 'No active share permission found for this document',
    };
  }

  if (activeShare.expiresAt && new Date(activeShare.expiresAt) <= now) {
    // Lazily transition expired share
    activeShare.status = 'expired';
    await activeShare.save();
    return {
      allowed: false,
      reason: 'Document share has expired',
    };
  }

  if (action === 'share' || action === 'delete') {
    return {
      allowed: false,
      reason: 'Only the document owner or Super Admin can share or delete this document',
    };
  }

  if (action === 'download') {
    if (activeShare.permission !== 'view_and_download') {
      return {
        allowed: false,
        reason: 'Your permission is View Only; downloading is prohibited',
      };
    }
    if (
      document.classification === 'Highly Confidential' &&
      policy.dlpPolicy?.restrictDownloadForHighlyConfidential
    ) {
      return {
        allowed: false,
        reason: 'DLP policy blocks downloading Highly Confidential documents',
      };
    }
  }

  return {
    allowed: true,
    accessLevel: activeShare.permission,
    shareId: activeShare._id,
    canView: true,
    canDownload:
      activeShare.permission === 'view_and_download' &&
      !(
        document.classification === 'Highly Confidential' &&
        policy.dlpPolicy?.restrictDownloadForHighlyConfidential
      ),
    canShare: false,
    canDelete: false,
    watermarkRequired:
      Boolean(policy.dlpPolicy?.watermarkPreviews) ||
      document.classification === 'Confidential' ||
      document.classification === 'Highly Confidential',
  };
}

module.exports = {
  authorizeDocumentAccess,
};
