const fs = require('fs');
const path = require('path');
const Document = require('../models/Document');
const Share = require('../models/Share');
const User = require('../models/User');
const Approval = require('../models/Approval');
const DocumentRequest = require('../models/DocumentRequest');
const { getOrCreatePolicy } = require('../services/policyService');
const {
  savePrivateDocumentBuffer,
  readPrivateDocumentPath,
  deletePrivateDocument,
} = require('../services/storageService');
const { authorizeDocumentAccess } = require('../services/accessService');
const { recordAuditEvent } = require('../services/auditService');

const ALLOWED_MIME_MAP = {
  pdf: ['application/pdf'],
  doc: ['application/msword', 'application/octet-stream'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ],
  xls: ['application/vnd.ms-excel', 'application/octet-stream'],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
  ],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  txt: ['text/plain'],
  md: ['text/markdown', 'text/plain'],
};

function sanitizeDocumentForClient(doc, extra = {}) {
  return {
    id: doc._id,
    title: doc.title,
    originalName: doc.originalName,
    description: doc.description,
    mimeType: doc.mimeType,
    extension: doc.extension,
    sizeBytes: doc.sizeBytes,
    checksumSha256: doc.checksumSha256,
    classification: doc.classification,
    status: doc.status,
    isPrivate: doc.isPrivate,
    ownerId: doc.ownerId,
    organizationId: doc.organizationId,
    expiresAt: doc.expiresAt,
    version: doc.version,
    isSigned: doc.isSigned,
    lastViewedAt: doc.lastViewedAt,
    lastDownloadedAt: doc.lastDownloadedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...extra,
  };
}

async function createOrUploadDocument(req, res, next) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    const allowedExts = policy.documentPolicy?.allowedExtensions || [
      'pdf',
      'doc',
      'docx',
      'xls',
      'xlsx',
      'png',
      'jpg',
      'jpeg',
    ];
    const maxBytes = (policy.documentPolicy?.maxUploadSizeMb || 25) * 1024 * 1024;

    let buffer;
    let originalName;
    let mimeType;
    let ext;

    if (req.file) {
      if (req.file.size > maxBytes) {
        return res.status(400).json({
          error: `File exceeds policy limit of ${policy.documentPolicy?.maxUploadSizeMb || 25} MB`,
        });
      }
      originalName = path.basename(req.file.originalname);
      ext = path.extname(originalName).replace('.', '').toLowerCase();
      mimeType = req.file.mimetype;

      if (!allowedExts.includes(ext)) {
        return res.status(400).json({
          error: `Unsupported or disallowed file extension (.${ext})`,
        });
      }
      const allowedMimes = ALLOWED_MIME_MAP[ext];
      if (allowedMimes && !allowedMimes.includes(mimeType)) {
        return res.status(400).json({
          error: `MIME type ${mimeType} does not match .${ext} file signature`,
        });
      }
      buffer = req.file.buffer;
    } else if (req.body.content !== undefined) {
      // Creating a secure authored document directly (New Document modal)
      const content = String(req.body.content || '');
      const titleSlug = String(req.body.title || 'untitled-document')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-');
      ext = 'txt';
      originalName = `${titleSlug}.txt`;
      mimeType = 'text/plain';
      buffer = Buffer.from(content, 'utf8');
    } else {
      return res.status(400).json({ error: 'Please attach a file or provide document content' });
    }

    const stored = savePrivateDocumentBuffer(buffer, ext);
    const classification =
      req.body.classification || policy.documentPolicy?.defaultClassification || 'Internal';
    const status = req.body.status || 'Final';

    const doc = await Document.create({
      title: (req.body.title || originalName).trim(),
      originalName,
      description: req.body.description || '',
      storageKey: stored.storageKey,
      mimeType,
      extension: ext,
      sizeBytes: stored.sizeBytes,
      checksumSha256: stored.checksumSha256,
      classification,
      status,
      isPrivate: true,
      ownerId: req.user._id,
      organizationId: req.user.organizationId,
      expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
    });

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document',
      targetId: doc._id,
      targetLabel: doc.title,
      action: 'DOCUMENT_UPLOADED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: {
        classification: doc.classification,
        extension: doc.extension,
        sizeBytes: doc.sizeBytes,
      },
    });

    res.status(201).json({
      document: sanitizeDocumentForClient(doc, {
        accessLevel: 'owner',
        canView: true,
        canDownload: true,
        canShare: true,
        canDelete: true,
      }),
    });
  } catch (err) {
    next(err);
  }
}

async function listDocuments(req, res, next) {
  try {
    const {
      tab = 'mine',
      search = '',
      classification = '',
      fileType = '',
      status = '',
      sort = 'newest',
    } = req.query;

    const orgId = req.user.organizationId;
    const now = new Date();

    // Active shares where user is recipient
    const incomingShares = await Share.find({
      recipientId: req.user._id,
      organizationId: orgId,
      status: 'active',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).lean();

    const incomingShareMap = new Map(
      incomingShares.map((s) => [String(s.documentId), s])
    );
    const sharedWithMeIds = incomingShares.map((s) => s.documentId);

    // Shares created by current user
    const outgoingShares = await Share.find({
      sharedBy: req.user._id,
      organizationId: orgId,
      status: { $in: ['active', 'pending_approval'] },
    }).lean();
    const sharedByMeIds = [...new Set(outgoingShares.map((s) => String(s.documentId)))];

    const baseFilter = { organizationId: orgId, isDeleted: false };
    if (classification) baseFilter.classification = classification;
    if (fileType) baseFilter.extension = String(fileType).toLowerCase();
    if (status) baseFilter.status = status;
    if (search) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      baseFilter.$or = [{ title: rx }, { originalName: rx }, { description: rx }];
    }

    if (tab === 'mine') {
      baseFilter.ownerId = req.user._id;
    } else if (tab === 'shared_with_me') {
      baseFilter._id = { $in: sharedWithMeIds };
    } else if (tab === 'shared_by_me') {
      baseFilter._id = { $in: sharedByMeIds };
    } else if (tab === 'all') {
      if (req.user.role !== 'SUPER_ADMIN') {
        baseFilter.$and = [
          {
            $or: [
              { ownerId: req.user._id },
              { _id: { $in: sharedWithMeIds } },
              { classification: 'Public' },
            ],
          },
        ];
      }
    }

    const sortDir = sort === 'oldest' ? 1 : -1;
    const docs = await Document.find(baseFilter)
      .populate('ownerId', 'name email role')
      .sort({ createdAt: sortDir })
      .lean();

    const result = [];
    for (const d of docs) {
      const ownerObj = d.ownerId;
      const isOwner = String(ownerObj?._id || ownerObj) === String(req.user._id);
      const share = incomingShareMap.get(String(d._id));

      result.push(
        sanitizeDocumentForClient(d, {
          owner: ownerObj && ownerObj.email ? { id: ownerObj._id, name: ownerObj.name, email: ownerObj.email } : null,
          accessLevel: isOwner
            ? 'owner'
            : share
            ? share.permission
            : req.user.role === 'SUPER_ADMIN'
            ? 'super_admin_oversight'
            : 'org_public',
          shareInfo: share
            ? {
                shareId: share._id,
                permission: share.permission,
                expiresAt: share.expiresAt,
              }
            : null,
          canView: true,
          canDownload:
            isOwner ||
            req.user.role === 'SUPER_ADMIN' ||
            (share && share.permission === 'view_and_download'),
          canShare: isOwner || req.user.role === 'SUPER_ADMIN',
          canDelete: isOwner || req.user.role === 'SUPER_ADMIN',
        })
      );
    }

    res.json({ documents: result });
  } catch (err) {
    next(err);
  }
}

async function getDocumentById(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id).populate('ownerId', 'name email role');
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'view' });
    if (!authz.allowed) {
      await recordAuditEvent({
        category: 'security',
        organizationId: req.user.organizationId,
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'document',
        targetId: doc._id,
        targetLabel: doc.title,
        action: 'DOCUMENT_ACCESS_DENIED',
        outcome: 'DENIED',
        ipAddress: req.clientIp,
        metadata: { reason: authz.reason },
      });
      return res.status(403).json({ error: authz.reason });
    }

    let shares = [];
    if (authz.canShare) {
      shares = await Share.find({ documentId: doc._id })
        .populate('recipientId', 'name email role')
        .populate('sharedBy', 'name email')
        .sort({ createdAt: -1 })
        .lean();
    }

    res.json({
      document: sanitizeDocumentForClient(doc, {
        owner: doc.ownerId
          ? { id: doc.ownerId._id, name: doc.ownerId.name, email: doc.ownerId.email }
          : null,
        ...authz,
      }),
      shares,
    });
  } catch (err) {
    next(err);
  }
}

async function streamDocument(req, res, next, mode = 'view') {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: mode });
    if (!authz.allowed) {
      await recordAuditEvent({
        category: 'security',
        organizationId: req.user.organizationId,
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'document',
        targetId: doc._id,
        targetLabel: doc.title,
        action: mode === 'download' ? 'UNAUTHORIZED_DOWNLOAD_BLOCKED' : 'UNAUTHORIZED_VIEW_BLOCKED',
        outcome: 'DENIED',
        ipAddress: req.clientIp,
        metadata: { reason: authz.reason },
      });
      return res.status(403).json({ error: authz.reason });
    }

    const filePath = readPrivateDocumentPath(doc.storageKey);
    if (!filePath) {
      return res.status(404).json({ error: 'Document binary not found in private storage' });
    }

    if (mode === 'view') {
      doc.lastViewedAt = new Date();
    } else {
      doc.lastDownloadedAt = new Date();
    }
    await doc.save();

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document',
      targetId: doc._id,
      targetLabel: doc.title,
      action: mode === 'download' ? 'DOCUMENT_DOWNLOADED' : 'DOCUMENT_VIEWED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { accessLevel: authz.accessLevel, classification: doc.classification },
    });

    // Strict Zero-Trust no-cache headers so revoked recipients cannot rely on stale HTTP caches
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `${mode === 'download' ? 'attachment' : 'inline'}; filename="${encodeURIComponent(doc.originalName)}"`
    );

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

async function viewDocument(req, res, next) {
  return streamDocument(req, res, next, 'view');
}

async function downloadDocument(req, res, next) {
  return streamDocument(req, res, next, 'download');
}

async function deleteDocument(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'delete' });
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }

    doc.isDeleted = true;
    doc.status = 'Revoked';
    await doc.save();

    // Immediately revoke all active shares for deleted doc
    await Share.updateMany(
      { documentId: doc._id, status: { $in: ['active', 'pending_approval'] } },
      { $set: { status: 'revoked', revokedAt: new Date(), revokedBy: req.user._id, revokeReason: 'Document deleted' } }
    );

    deletePrivateDocument(doc.storageKey);

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document',
      targetId: doc._id,
      targetLabel: doc.title,
      action: 'DOCUMENT_DELETED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.json({ message: 'Document deleted and all active shares revoked' });
  } catch (err) {
    next(err);
  }
}

async function shareDocument(req, res, next) {
  try {
    const { recipientEmail, recipientId, permission = 'view_only', expiresAt, requiresApproval = false, notes = '' } =
      req.body;

    const doc = await Document.findById(req.params.id);
    if (!doc || doc.isDeleted) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'share' });
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }

    const recipient = recipientId
      ? await User.findById(recipientId)
      : await User.findOne({ email: String(recipientEmail || '').toLowerCase().trim() });

    if (!recipient || recipient.status !== 'active') {
      return res.status(404).json({ error: 'Active recipient user not found' });
    }

    if (String(recipient.organizationId) !== String(req.user.organizationId)) {
      return res.status(403).json({ error: 'Cannot share outside your organization boundary' });
    }

    if (String(recipient._id) === String(doc.ownerId)) {
      return res.status(400).json({ error: 'Document owner already has full access' });
    }

    const policy = await getOrCreatePolicy(req.user.organizationId);
    const needsApproval =
      Boolean(requiresApproval) ||
      (Boolean(policy.documentPolicy?.requireApprovalForExternalOrHighClass) &&
        doc.classification === 'Highly Confidential' &&
        req.user.role !== 'SUPER_ADMIN');

    // Revoke any previous share for the same recipient on this doc before creating the new record
    await Share.updateMany(
      { documentId: doc._id, recipientId: recipient._id, status: { $in: ['active', 'pending_approval'] } },
      { $set: { status: 'revoked', revokedAt: new Date(), revokedBy: req.user._id, revokeReason: 'Superseded by updated share' } }
    );

    const share = await Share.create({
      documentId: doc._id,
      organizationId: req.user.organizationId,
      sharedBy: req.user._id,
      recipientId: recipient._id,
      permission,
      status: needsApproval ? 'pending_approval' : 'active',
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      requiresApproval: needsApproval,
      notes,
    });

    if (needsApproval) {
      const approval = await Approval.create({
        organizationId: req.user.organizationId,
        type: 'document_share',
        requesterId: req.user._id,
        documentId: doc._id,
        shareId: share._id,
        targetUserId: recipient._id,
        requestedPermission: permission,
        justification: notes || `Share ${doc.classification} document "${doc.title}" with ${recipient.email}`,
      });
      share.approvalId = approval._id;
      await share.save();
    } else if (doc.status === 'Final' || doc.status === 'Draft') {
      doc.status = 'Shared';
      await doc.save();
    }

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document',
      targetId: doc._id,
      targetLabel: `${doc.title} -> ${recipient.email}`,
      action: 'DOCUMENT_SHARED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: {
        recipientEmail: recipient.email,
        permission,
        status: share.status,
        expiresAt: share.expiresAt,
      },
    });

    const populated = await Share.findById(share._id)
      .populate('recipientId', 'name email role')
      .populate('sharedBy', 'name email');

    res.status(201).json({ share: populated });
  } catch (err) {
    next(err);
  }
}

async function listDocumentShares(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc || doc.isDeleted) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'share' });
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }

    const shares = await Share.find({ documentId: doc._id })
      .populate('recipientId', 'name email role')
      .populate('sharedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ shares });
  } catch (err) {
    next(err);
  }
}

async function updateDocumentShare(req, res, next) {
  try {
    const { permission, expiresAt } = req.body;
    const doc = await Document.findById(req.params.id);
    if (!doc || doc.isDeleted) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'share' });
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }

    const share = await Share.findOne({ _id: req.params.shareId, documentId: doc._id }).populate(
      'recipientId',
      'name email'
    );
    if (!share) {
      return res.status(404).json({ error: 'Share record not found' });
    }

    if (permission) share.permission = permission;
    if (expiresAt !== undefined) share.expiresAt = expiresAt ? new Date(expiresAt) : null;
    await share.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'share',
      targetId: share._id,
      targetLabel: `${doc.title} (${share.recipientId?.email || share.recipientId})`,
      action: 'PERMISSION_CHANGED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { permission: share.permission, expiresAt: share.expiresAt },
    });

    res.json({ share });
  } catch (err) {
    next(err);
  }
}

async function revokeDocumentShare(req, res, next) {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const authz = await authorizeDocumentAccess({ user: req.user, document: doc, action: 'share' });
    if (!authz.allowed) {
      return res.status(403).json({ error: authz.reason });
    }

    const share = await Share.findOne({ _id: req.params.shareId, documentId: doc._id }).populate(
      'recipientId',
      'name email'
    );
    if (!share) {
      return res.status(404).json({ error: 'Share record not found' });
    }

    share.status = 'revoked';
    share.revokedAt = new Date();
    share.revokedBy = req.user._id;
    share.revokeReason = req.body?.reason || 'Access revoked by owner/administrator';
    await share.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'share',
      targetId: share._id,
      targetLabel: `${doc.title} (${share.recipientId?.email || share.recipientId})`,
      action: 'PERMISSION_REVOKED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: {
        recipientEmail: share.recipientId?.email,
        reason: share.revokeReason,
      },
    });

    res.json({
      message: 'Access revoked immediately. Subsequent document requests by this recipient are blocked.',
      share,
    });
  } catch (err) {
    next(err);
  }
}

async function listDocumentRequests(req, res, next) {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.user.role === 'USER') {
      filter.$or = [{ requesterId: req.user._id }, { targetOwnerId: req.user._id }];
    }
    const requests = await DocumentRequest.find(filter)
      .populate('requesterId', 'name email')
      .populate('targetOwnerId', 'name email')
      .populate('documentId', 'title classification')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ requests });
  } catch (err) {
    next(err);
  }
}

async function createDocumentRequest(req, res, next) {
  try {
    const { requestedTitle, reason, requestedPermission = 'view_only', documentId, targetOwnerEmail } =
      req.body;

    let targetOwnerId = null;
    if (targetOwnerEmail) {
      const owner = await User.findOne({
        email: String(targetOwnerEmail).toLowerCase().trim(),
        organizationId: req.user.organizationId,
      });
      if (owner) targetOwnerId = owner._id;
    } else if (documentId) {
      const doc = await Document.findOne({ _id: documentId, organizationId: req.user.organizationId });
      if (doc) targetOwnerId = doc.ownerId;
    }

    const request = await DocumentRequest.create({
      organizationId: req.user.organizationId,
      requesterId: req.user._id,
      targetOwnerId,
      documentId: documentId || null,
      requestedTitle,
      reason,
      requestedPermission,
    });

    // Also mirror an approval record if targeting an existing document
    if (documentId) {
      await Approval.create({
        organizationId: req.user.organizationId,
        type: 'document_access',
        requesterId: req.user._id,
        documentId,
        targetUserId: req.user._id,
        requestedPermission,
        justification: reason,
      });
    }

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document_request',
      targetId: request._id,
      targetLabel: requestedTitle,
      action: 'DOCUMENT_ACCESS_REQUESTED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.status(201).json({ request });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createOrUploadDocument,
  listDocuments,
  getDocumentById,
  viewDocument,
  downloadDocument,
  deleteDocument,
  shareDocument,
  listDocumentShares,
  updateDocumentShare,
  revokeDocumentShare,
  listDocumentRequests,
  createDocumentRequest,
};
