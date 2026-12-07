const mongoose = require('mongoose');
const User = require('../models/User');
const Document = require('../models/Document');
const Share = require('../models/Share');
const Session = require('../models/Session');
const AuditLog = require('../models/AuditLog');
const Approval = require('../models/Approval');
const TrustedDevice = require('../models/TrustedDevice');
const { getOrCreatePolicy } = require('../services/policyService');

async function getOverview(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const now = new Date();
    const policy = await getOrCreatePolicy(orgId);

    if (req.user.role === 'SUPER_ADMIN') {
      const [
        totalUsers,
        activeUsers,
        totalDocuments,
        sharedDocuments,
        activeSessions,
        securityEvents,
        pendingApprovals,
        failedAuthAttempts,
        trustedDevicesCount,
        recentActivity,
      ] = await Promise.all([
        User.countDocuments({ organizationId: orgId }),
        User.countDocuments({ organizationId: orgId, status: 'active' }),
        Document.countDocuments({ organizationId: orgId, isDeleted: false }),
        Share.distinct('documentId', { organizationId: orgId, status: 'active' }).then((r) => r.length),
        Session.countDocuments({
          organizationId: orgId,
          revokedAt: null,
          expiresAt: { $gt: now },
        }),
        AuditLog.countDocuments({
          $or: [{ organizationId: orgId }, { organizationId: null }],
          category: 'security',
        }),
        Approval.countDocuments({ organizationId: orgId, status: 'pending' }),
        AuditLog.countDocuments({
          $or: [{ organizationId: orgId }, { organizationId: null }],
          action: { $in: ['LOGIN_FAILED', 'MFA_VERIFICATION_FAILED', 'LOGIN_LOCKED_OUT'] },
        }),
        TrustedDevice.countDocuments({ userId: req.user._id, status: 'active' }),
        AuditLog.find({ $or: [{ organizationId: orgId }, { organizationId: null }] })
          .sort({ sequence: -1 })
          .limit(12)
          .lean(),
      ]);

      return res.json({
        role: req.user.role,
        stats: {
          totalUsers,
          activeUsers,
          totalDocuments,
          sharedDocuments,
          activeSessions,
          securityEvents,
          pendingApprovals,
          failedAuthAttempts,
        },
        securityStatus: {
          mfaStatus: req.user.mfaEnabled ? 'Enabled' : 'Not Configured',
          passwordStrength: `Enforced (${policy.authentication?.minPasswordLength || 10}+ chars)`,
          sessionSecurity: req.session.mfaVerified ? 'MFA Verified HTTP-Only Session' : 'Pending MFA',
          lastLogin: req.user.lastLoginAt,
          databaseConnection: mongoose.connection.readyState === 1 ? 'Connected (MongoDB)' : 'Disconnected',
          storageSecurity: 'Private Non-Web Storage (Zero Public Links)',
          trustedWorkstations: trustedDevicesCount,
          desktopGatedEnabled: Boolean(policy.dlpPolicy?.requireTrustedDeviceForSuperAdmin),
        },
        recentActivity,
      });
    }

    if (req.user.role === 'ADMIN') {
      const incomingShares = await Share.find({
        recipientId: req.user._id,
        organizationId: orgId,
        status: 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }).distinct('documentId');

      const [
        scopedUsers,
        accessibleDocs,
        pendingApprovals,
        recentActivity,
      ] = await Promise.all([
        User.countDocuments({ organizationId: orgId, role: { $ne: 'SUPER_ADMIN' } }),
        Document.countDocuments({
          organizationId: orgId,
          isDeleted: false,
          $or: [{ ownerId: req.user._id }, { _id: { $in: incomingShares } }, { classification: 'Public' }],
        }),
        Approval.countDocuments({ organizationId: orgId, status: 'pending' }),
        AuditLog.find({ organizationId: orgId, actorRole: { $ne: 'SUPER_ADMIN' } })
          .sort({ sequence: -1 })
          .limit(10)
          .lean(),
      ]);

      return res.json({
        role: req.user.role,
        stats: {
          scopedUsers,
          accessibleDocuments: accessibleDocs,
          pendingApprovals,
          activeSharesReceived: incomingShares.length,
        },
        securityStatus: {
          adminRole: 'Scoped Organization Administrator',
          mfaStatus: req.user.mfaEnabled ? 'Enabled' : 'Not Configured',
          lastLogin: req.user.lastLoginAt,
          sessionStatus: 'Active (HTTP-Only + CSRF Protected)',
          securityStatus: 'Zero-Trust Organization Isolation Active',
        },
        recentActivity,
      });
    }

    // Standard USER overview
    const [ownedDocs, sharedWithMe, sharedByMe, activeSessions, recentActivity] = await Promise.all([
      Document.countDocuments({ organizationId: orgId, ownerId: req.user._id, isDeleted: false }),
      Share.countDocuments({
        organizationId: orgId,
        recipientId: req.user._id,
        status: 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }),
      Share.countDocuments({
        organizationId: orgId,
        sharedBy: req.user._id,
        status: 'active',
      }),
      Session.countDocuments({
        userId: req.user._id,
        revokedAt: null,
        expiresAt: { $gt: now },
      }),
      AuditLog.find({ organizationId: orgId, actorId: req.user._id })
        .sort({ sequence: -1 })
        .limit(10)
        .lean(),
    ]);

    return res.json({
      role: req.user.role,
      stats: {
        ownedDocuments: ownedDocs,
        sharedWithMe,
        sharedByMe,
        activeSessions,
      },
      securityStatus: {
        mfaStatus: req.user.mfaEnabled ? 'Enabled' : 'Recommended',
        lastLogin: req.user.lastLoginAt,
        sessionStatus: 'Active & Verified',
        storageSecurity: 'Private Encrypted-at-Rest Ready',
      },
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
}

async function globalSearch(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const classification = String(req.query.classification || '').trim();
    if (!q && !classification) {
      return res.json({ documents: [], users: [], auditLogs: [], shares: [] });
    }

    const rx = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
    const orgId = req.user.organizationId;
    const now = new Date();

    // 1. Authorized Documents only
    const incomingShareDocIds = await Share.find({
      recipientId: req.user._id,
      organizationId: orgId,
      status: 'active',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).distinct('documentId');

    const docFilter = {
      organizationId: orgId,
      isDeleted: false,
    };
    if (classification) docFilter.classification = classification;
    if (rx) {
      docFilter.$or = [{ title: rx }, { originalName: rx }, { description: rx }];
    }
    if (req.user.role !== 'SUPER_ADMIN') {
      docFilter.$and = [
        ...(docFilter.$and || []),
        {
          $or: [
            { ownerId: req.user._id },
            { _id: { $in: incomingShareDocIds } },
            { classification: 'Public' },
          ],
        },
      ];
    }

    const documents = await Document.find(docFilter)
      .select('title originalName classification status extension sizeBytes createdAt ownerId')
      .limit(20)
      .lean();

    // 2. Authorized Users (ADMIN / SUPER_ADMIN only; USER sees none or self)
    let users = [];
    if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
      const userFilter = { organizationId: orgId };
      if (req.user.role === 'ADMIN') userFilter.role = { $ne: 'SUPER_ADMIN' };
      if (rx) userFilter.$or = [{ name: rx }, { email: rx }];
      users = await User.find(userFilter).select('name email role status mfaEnabled').limit(15).lean();
    }

    // 3. Authorized Audit Logs
    const auditFilter = { organizationId: orgId };
    if (req.user.role === 'USER') auditFilter.actorId = req.user._id;
    if (req.user.role === 'ADMIN') auditFilter.actorRole = { $ne: 'SUPER_ADMIN' };
    if (rx) {
      auditFilter.$or = [{ action: rx }, { actorEmail: rx }, { targetLabel: rx }, { eventId: rx }];
    }
    const auditLogs = await AuditLog.find(auditFilter).sort({ sequence: -1 }).limit(15).lean();

    // 4. Authorized Shares (only shares involving current user, or org shares for Super Admin)
    const shareFilter = { organizationId: orgId };
    if (req.user.role !== 'SUPER_ADMIN') {
      shareFilter.$or = [{ sharedBy: req.user._id }, { recipientId: req.user._id }];
    }
    const sharesRaw = await Share.find(shareFilter)
      .populate('documentId', 'title classification')
      .populate('recipientId', 'name email')
      .populate('sharedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const shares = rx
      ? sharesRaw.filter(
          (s) =>
            rx.test(s.documentId?.title || '') ||
            rx.test(s.recipientId?.email || '') ||
            rx.test(s.sharedBy?.email || '')
        )
      : sharesRaw;

    res.json({ documents, users, auditLogs, shares: shares.slice(0, 15) });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  globalSearch,
};
