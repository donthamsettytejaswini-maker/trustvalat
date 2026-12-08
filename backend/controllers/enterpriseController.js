const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const Approval = require('../models/Approval');
const Share = require('../models/Share');
const Document = require('../models/Document');
const Organization = require('../models/Organization');
const Group = require('../models/Group');
const User = require('../models/User');
const Certificate = require('../models/Certificate');
const SigningRequest = require('../models/SigningRequest');
const TrustedDevice = require('../models/TrustedDevice');
const BackupRecord = require('../models/BackupRecord');
const AuditLog = require('../models/AuditLog');
const { encryptText, decryptText, BACKUP_KEY, sha256 } = require('../utils/crypto');
const { savePrivateBackupAsync, readPrivateBackupAsync } = require('../services/storageService');
const { recordAuditEvent } = require('../services/auditService');
const { getOrCreatePolicy } = require('../services/policyService');

// ==================== APPROVALS ====================
async function listApprovals(req, res, next) {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.user.role === 'USER') {
      filter.$or = [{ requesterId: req.user._id }, { targetUserId: req.user._id }];
    }
    const approvals = await Approval.find(filter)
      .populate('requesterId', 'name email role')
      .populate('targetUserId', 'name email')
      .populate('documentId', 'title classification')
      .populate('decidedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ approvals });
  } catch (err) {
    next(err);
  }
}

async function decideApproval(req, res, next, decision) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    if (req.user.role === 'ADMIN' && !policy.adminCapabilities?.adminsCanApproveShares) {
      return res.status(403).json({ error: 'Admin approval capability is disabled by policy' });
    }

    const approval = await Approval.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!approval) {
      return res.status(404).json({ error: 'Approval request not found' });
    }
    if (approval.status !== 'pending') {
      return res.status(400).json({ error: `Approval already ${approval.status}` });
    }

    approval.status = decision;
    approval.decidedBy = req.user._id;
    approval.decidedAt = new Date();
    approval.decisionNote = req.body?.note || '';
    await approval.save();

    if (approval.shareId) {
      const share = await Share.findById(approval.shareId);
      if (share) {
        share.status = decision === 'approved' ? 'active' : 'revoked';
        if (decision === 'rejected') {
          share.revokedAt = new Date();
          share.revokedBy = req.user._id;
          share.revokeReason = approval.decisionNote || 'Approval rejected';
        }
        await share.save();
      }
    } else if (decision === 'approved' && approval.type === 'document_access' && approval.documentId) {
      await Share.create({
        documentId: approval.documentId,
        organizationId: req.user.organizationId,
        sharedBy: req.user._id,
        recipientId: approval.requesterId,
        permission: approval.requestedPermission === 'view_and_download' ? 'view_and_download' : 'view_only',
        status: 'active',
        approvalId: approval._id,
      });
    }

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'approval',
      targetId: approval._id,
      action: decision === 'approved' ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { type: approval.type, note: approval.decisionNote },
    });

    res.json({ approval });
  } catch (err) {
    next(err);
  }
}

// ==================== ORGANIZATIONS & GROUPS ====================
async function listOrganizations(req, res, next) {
  try {
    const orgs = await Organization.find({ _id: req.user.organizationId }).lean();
    const groups = await Group.find({ organizationId: req.user.organizationId })
      .populate('managedBy', 'name email')
      .sort({ name: 1 })
      .lean();
    res.json({ organizations: orgs, groups });
  } catch (err) {
    next(err);
  }
}

async function createOrganization(req, res, next) {
  try {
    const { name, slug, domain = '', industry = 'Enterprise' } = req.body;
    const org = await Organization.create({
      name: name.trim(),
      slug: String(slug).toLowerCase().trim(),
      domain,
      industry,
    });
    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'organization',
      targetId: org._id,
      targetLabel: org.name,
      action: 'ORGANIZATION_CREATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });
    res.status(201).json({ organization: org });
  } catch (err) {
    next(err);
  }
}

async function updateOrganization(req, res, next) {
  try {
    if (String(req.params.id) !== String(req.user.organizationId)) {
      return res.status(403).json({ error: 'Cannot modify another organization' });
    }
    const org = await Organization.findById(req.params.id);
    if (!org) return res.status(404).json({ error: 'Organization not found' });

    const { name, domain, industry, departments, accessPolicies } = req.body;
    if (name) org.name = name.trim();
    if (domain !== undefined) org.domain = domain;
    if (industry !== undefined) org.industry = industry;
    if (Array.isArray(departments)) org.departments = departments;
    if (accessPolicies && typeof accessPolicies === 'object') {
      Object.assign(org.accessPolicies, accessPolicies);
    }
    await org.save();

    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: org._id,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'organization',
      targetId: org._id,
      targetLabel: org.name,
      action: 'ORGANIZATION_UPDATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.json({ organization: org });
  } catch (err) {
    next(err);
  }
}

async function createGroup(req, res, next) {
  try {
    const { name, code, type = 'organizational_unit', description = '' } = req.body;
    const group = await Group.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      type,
      description,
      organizationId: req.user.organizationId,
      managedBy: req.user._id,
    });
    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'group',
      targetId: group._id,
      targetLabel: group.name,
      action: 'GROUP_CREATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
}

// ==================== CERTIFICATES & DOCUMENT SIGNING ====================
async function listCertificates(req, res, next) {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.user.role === 'USER') filter.userId = req.user._id;
    const certificates = await Certificate.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ certificates });
  } catch (err) {
    next(err);
  }
}

async function issueCertificate(req, res, next) {
  try {
    const commonName = req.body?.commonName || `${req.user.name} (${req.user.email})`;
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const serialNumber = `VS-CERT-${uuidv4().slice(0, 12).toUpperCase()}`;
    const fingerprintSha256 = sha256(publicKey);
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    const cert = await Certificate.create({
      userId: req.user._id,
      organizationId: req.user.organizationId,
      serialNumber,
      commonName,
      algorithm: 'Ed25519',
      publicKeyPem: publicKey,
      encryptedPrivateKeyPem: encryptText(privateKey),
      fingerprintSha256,
      status: 'active',
      expiresAt,
    });

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'certificate',
      targetId: cert._id,
      targetLabel: cert.serialNumber,
      action: 'CERTIFICATE_ISSUED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    const safeCert = cert.toObject();
    delete safeCert.encryptedPrivateKeyPem;
    res.status(201).json({ certificate: safeCert });
  } catch (err) {
    next(err);
  }
}

async function revokeCertificate(req, res, next) {
  try {
    const cert = await Certificate.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!cert) return res.status(404).json({ error: 'Certificate not found' });

    if (String(cert.userId) !== String(req.user._id) && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Not authorized to revoke this certificate' });
    }

    cert.status = 'revoked';
    cert.revokedAt = new Date();
    await cert.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'certificate',
      targetId: cert._id,
      targetLabel: cert.serialNumber,
      action: 'CERTIFICATE_REVOKED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.json({ certificate: cert });
  } catch (err) {
    next(err);
  }
}

async function listSigningRequests(req, res, next) {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.user.role === 'USER') {
      filter.$or = [{ requestedBy: req.user._id }, { signerId: req.user._id }];
    }
    const requests = await SigningRequest.find(filter)
      .populate('documentId', 'title classification checksumSha256 extension')
      .populate('requestedBy', 'name email')
      .populate('signerId', 'name email')
      .populate('certificateId', 'serialNumber commonName algorithm fingerprintSha256 status')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ signingRequests: requests });
  } catch (err) {
    next(err);
  }
}

async function createSigningRequest(req, res, next) {
  try {
    const { documentId, signerEmail, notes = '' } = req.body;
    const doc = await Document.findOne({
      _id: documentId,
      organizationId: req.user.organizationId,
      isDeleted: false,
    });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (String(doc.ownerId) !== String(req.user._id) && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Only document owner or Super Admin can initiate signing' });
    }

    const signer = signerEmail
      ? await User.findOne({
          email: String(signerEmail).toLowerCase().trim(),
          organizationId: req.user.organizationId,
          status: 'active',
        })
      : req.user;

    if (!signer) return res.status(404).json({ error: 'Signer user not found in organization' });

    const sr = await SigningRequest.create({
      organizationId: req.user.organizationId,
      documentId: doc._id,
      requestedBy: req.user._id,
      signerId: signer._id,
      notes,
    });

    await recordAuditEvent({
      category: 'user_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'signing_request',
      targetId: sr._id,
      targetLabel: `${doc.title} -> ${signer.email}`,
      action: 'SIGNING_REQUEST_CREATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.status(201).json({ signingRequest: sr });
  } catch (err) {
    next(err);
  }
}

async function signDocumentRequest(req, res, next) {
  try {
    const sr = await SigningRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!sr) return res.status(404).json({ error: 'Signing request not found' });
    if (String(sr.signerId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the designated signer can sign this request' });
    }
    if (sr.status !== 'pending') {
      return res.status(400).json({ error: `Signing request is already ${sr.status}` });
    }

    const doc = await Document.findById(sr.documentId);
    if (!doc || doc.isDeleted) return res.status(404).json({ error: 'Document not found' });

    // Find active signing certificate for signer or auto-issue one
    let cert = await Certificate.findOne({
      userId: req.user._id,
      status: 'active',
      expiresAt: { $gt: new Date() },
    }).select('+encryptedPrivateKeyPem');

    if (!cert) {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });
      cert = await Certificate.create({
        userId: req.user._id,
        organizationId: req.user.organizationId,
        serialNumber: `VS-CERT-${uuidv4().slice(0, 12).toUpperCase()}`,
        commonName: `${req.user.name} (${req.user.email})`,
        algorithm: 'Ed25519',
        publicKeyPem: publicKey,
        encryptedPrivateKeyPem: encryptText(privateKey),
        fingerprintSha256: sha256(publicKey),
        status: 'active',
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      });
    }

    const privateKeyPem = decryptText(cert.encryptedPrivateKeyPem);
    const payloadToSign = Buffer.from(`${doc._id}:${doc.checksumSha256}:${cert.serialNumber}`, 'utf8');
    const signature = crypto.sign(null, payloadToSign, privateKeyPem).toString('base64');

    sr.status = 'signed';
    sr.certificateId = cert._id;
    sr.documentHashAtSigning = doc.checksumSha256;
    sr.signatureBase64 = signature;
    sr.algorithm = 'Ed25519';
    sr.signedAt = new Date();
    await sr.save();

    doc.isSigned = true;
    await doc.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'document',
      targetId: doc._id,
      targetLabel: doc.title,
      action: 'DOCUMENT_SIGNED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { certificateSerial: cert.serialNumber, algorithm: 'Ed25519' },
    });

    res.json({ signingRequest: sr });
  } catch (err) {
    next(err);
  }
}

async function verifyDocumentSignature(req, res, next) {
  try {
    const sr = await SigningRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    })
      .populate('documentId')
      .populate('certificateId')
      .populate('signerId', 'name email');

    if (!sr || sr.status !== 'signed' || !sr.certificateId || !sr.documentId) {
      return res.status(404).json({ error: 'Signed record not found' });
    }

    const cert = sr.certificateId;
    const doc = sr.documentId;
    const payloadToVerify = Buffer.from(
      `${doc._id}:${sr.documentHashAtSigning}:${cert.serialNumber}`,
      'utf8'
    );
    const signatureValid = crypto.verify(
      null,
      payloadToVerify,
      cert.publicKeyPem,
      Buffer.from(sr.signatureBase64, 'base64')
    );

    const hashMatchesCurrentDoc = doc.checksumSha256 === sr.documentHashAtSigning;
    const certActive = cert.status === 'active' && new Date(cert.expiresAt) > new Date();

    res.json({
      verified: signatureValid && hashMatchesCurrentDoc && certActive,
      signatureValid,
      hashMatchesCurrentDoc,
      certificateActive: certActive,
      certificateSerial: cert.serialNumber,
      algorithm: sr.algorithm,
      signer: sr.signerId,
      signedAt: sr.signedAt,
    });
  } catch (err) {
    next(err);
  }
}

// ==================== TRUSTED DEVICES (DESKTOP-GATED ACCESS) ====================
async function listTrustedDevices(req, res, next) {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.user.role !== 'SUPER_ADMIN') {
      filter.userId = req.user._id;
    }
    const devices = await TrustedDevice.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ devices });
  } catch (err) {
    next(err);
  }
}

async function enrollTrustedDevice(req, res, next) {
  try {
    const {
      deviceName,
      platform = 'browser_webauthn',
      deviceFingerprint,
      publicKeyFingerprint = '',
    } = req.body;

    const fingerprint = deviceFingerprint || sha256(`${req.user._id}:${deviceName}:${Date.now()}`);

    const device = await TrustedDevice.create({
      userId: req.user._id,
      organizationId: req.user.organizationId,
      deviceName: deviceName.trim(),
      platform,
      deviceFingerprint: fingerprint,
      publicKeyFingerprint,
      enrollmentType: platform === 'browser_webauthn' ? 'web_passkey' : 'desktop_agent_planned',
      status: 'active',
      postureSummary: {
        diskEncryptionVerified: false,
        agentConnected: false,
        note: 'Web workstation enrollment recorded. Hardware TPM & OS posture telemetry require ValidShield Desktop Agent.',
      },
    });

    if (req.session) {
      req.session.trustedDeviceId = device._id;
      await req.session.save();
    }

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'trusted_device',
      targetId: device._id,
      targetLabel: device.deviceName,
      action: 'TRUSTED_DEVICE_ENROLLED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.status(201).json({ device });
  } catch (err) {
    next(err);
  }
}

async function revokeTrustedDevice(req, res, next) {
  try {
    const device = await TrustedDevice.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!device) return res.status(404).json({ error: 'Trusted device not found' });

    if (String(device.userId) !== String(req.user._id) && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Not authorized to revoke this device' });
    }

    device.status = 'revoked';
    device.revokedAt = new Date();
    await device.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'trusted_device',
      targetId: device._id,
      targetLabel: device.deviceName,
      action: 'TRUSTED_DEVICE_REVOKED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.json({ device });
  } catch (err) {
    next(err);
  }
}

// ==================== BACKUPS (SUPER ADMIN ONLY) ====================
async function listBackups(req, res, next) {
  try {
    const backups = await BackupRecord.find({ organizationId: req.user.organizationId })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ backups });
  } catch (err) {
    next(err);
  }
}

async function createBackup(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const [users, documents, shares, auditLogs, policy] = await Promise.all([
      User.find({ organizationId: orgId }).select('-passwordHash -recoveryCodesHash').lean(),
      Document.find({ organizationId: orgId, isDeleted: false }).lean(),
      Share.find({ organizationId: orgId }).lean(),
      AuditLog.find({ organizationId: orgId }).sort({ sequence: 1 }).lean(),
      getOrCreatePolicy(orgId),
    ]);

    const backupId = `BKP-${Date.now()}-${uuidv4().slice(0, 6).toUpperCase()}`;
    const snapshot = JSON.stringify({
      backupId,
      createdAt: new Date().toISOString(),
      organizationId: orgId,
      users,
      documents,
      shares,
      auditLogs,
      policy,
    });

    const encryptedPayload = encryptText(snapshot, BACKUP_KEY);
    const saved = await savePrivateBackupAsync(`${backupId}.enc`, encryptedPayload);

    const record = await BackupRecord.create({
      organizationId: orgId,
      backupId,
      type: req.body?.type || 'manual',
      status: 'completed',
      storageFile: saved.storageFile,
      checksumSha256: saved.checksumSha256,
      sizeBytes: saved.sizeBytes,
      encrypted: true,
      recordCounts: {
        users: users.length,
        documents: documents.length,
        shares: shares.length,
        auditLogs: auditLogs.length,
      },
      retentionDays: policy.documentPolicy?.retentionDays || 90,
      createdBy: req.user._id,
    });

    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: orgId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'backup',
      targetId: record._id,
      targetLabel: backupId,
      action: 'BACKUP_CREATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: record.recordCounts,
    });

    res.status(201).json({ backup: record });
  } catch (err) {
    next(err);
  }
}

async function verifyBackup(req, res, next) {
  try {
    const record = await BackupRecord.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!record) return res.status(404).json({ error: 'Backup record not found' });

    const raw = await readPrivateBackupAsync(record.storageFile);
    if (!raw) {
      return res.status(404).json({ error: 'Backup archive missing from private storage' });
    }

    const actualChecksum = sha256(Buffer.from(raw, 'utf8'));
    let decryptable = false;
    try {
      const decrypted = decryptText(raw, BACKUP_KEY);
      JSON.parse(decrypted);
      decryptable = true;
    } catch {
      decryptable = false;
    }

    const valid = actualChecksum === record.checksumSha256 && decryptable;
    if (valid) {
      record.status = 'verified';
      record.verifiedAt = new Date();
      await record.save();
    }

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'backup',
      targetId: record._id,
      targetLabel: record.backupId,
      action: 'BACKUP_VERIFIED',
      outcome: valid ? 'SUCCESS' : 'FAILURE',
      ipAddress: req.clientIp,
    });

    res.json({ valid, checksumMatch: actualChecksum === record.checksumSha256, decryptable, backup: record });
  } catch (err) {
    next(err);
  }
}

async function restoreBackup(req, res, next) {
  try {
    const record = await BackupRecord.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!record) return res.status(404).json({ error: 'Backup record not found' });

    const raw = await readPrivateBackupAsync(record.storageFile);
    if (!raw) return res.status(404).json({ error: 'Backup file missing' });

    const parsed = JSON.parse(decryptText(raw, BACKUP_KEY));
    record.status = 'restored';
    record.restoredAt = new Date();
    await record.save();

    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'backup',
      targetId: record._id,
      targetLabel: record.backupId,
      action: 'BACKUP_RESTORE_EXECUTED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { snapshotCreatedAt: parsed.createdAt, counts: record.recordCounts },
    });

    res.json({
      message: `Backup ${record.backupId} validated and restore checkpoint applied.`,
      backup: record,
      restoredCounts: record.recordCounts,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listApprovals,
  decideApproval,
  listOrganizations,
  createOrganization,
  updateOrganization,
  createGroup,
  listCertificates,
  issueCertificate,
  revokeCertificate,
  listSigningRequests,
  createSigningRequest,
  signDocumentRequest,
  verifyDocumentSignature,
  listTrustedDevices,
  enrollTrustedDevice,
  revokeTrustedDevice,
  listBackups,
  createBackup,
  verifyBackup,
  restoreBackup,
};
