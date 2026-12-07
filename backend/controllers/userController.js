const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Group = require('../models/Group');
const { getOrCreatePolicy, validatePasswordAgainstPolicy } = require('../services/policyService');
const { recordAuditEvent } = require('../services/auditService');
const { sanitizeUser } = require('./authController');

async function listUsers(req, res, next) {
  try {
    const { search = '', role = '', status = '' } = req.query;
    const filter = { organizationId: req.user.organizationId };

    if (role) filter.role = role;
    if (status) filter.status = status;
    if (req.user.role === 'ADMIN') {
      // Scoped Admin cannot see/manage SUPER_ADMIN accounts as privileged targets, or sees non-super-admin
      filter.role = { $ne: 'SUPER_ADMIN' };
    }
    if (search) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
    }

    const users = await User.find(filter)
      .populate('groups', 'name code type')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      users: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        role: u.role,
        status: u.status,
        groups: u.groups,
        mfaEnabled: u.mfaEnabled,
        mfaRequired: u.mfaRequired,
        allowedMfaMethods: u.allowedMfaMethods,
        mustChangePassword: u.mustChangePassword,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function listRecipientDirectory(req, res, next) {
  try {
    const users = await User.find({
      organizationId: req.user.organizationId,
      status: 'active',
      _id: { $ne: req.user._id },
    })
      .select('name email role')
      .sort({ name: 1 })
      .lean();

    res.json({
      recipients: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      mobile = '',
      role = 'USER',
      groups = [],
      mustChangePassword = true,
      allowedMfaMethods = [],
      mfaRequired = false,
    } = req.body;

    const policy = await getOrCreatePolicy(req.user.organizationId);

    // Enforce Admin capability boundaries
    if (req.user.role === 'ADMIN') {
      if (!policy.adminCapabilities?.adminsCanCreateUsers) {
        return res.status(403).json({ error: 'Admin user creation is disabled by policy' });
      }
      if (role !== 'USER') {
        await recordAuditEvent({
          category: 'security',
          organizationId: req.user.organizationId,
          actorId: req.user._id,
          actorEmail: req.user.email,
          actorRole: req.user.role,
          targetType: 'user',
          targetLabel: email,
          action: 'PRIVILEGE_ESCALATION_BLOCKED',
          outcome: 'DENIED',
          ipAddress: req.clientIp,
          metadata: { attemptedRole: role },
        });
        return res.status(403).json({
          error: 'Only Super Admins can create or promote privileged administrator accounts',
        });
      }
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const pwdCheck = validatePasswordAgainstPolicy(password, policy);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.errors[0], details: pwdCheck.errors });
    }

    // Validate groups belong to same organization
    let validGroupIds = [];
    if (Array.isArray(groups) && groups.length > 0) {
      const foundGroups = await Group.find({
        _id: { $in: groups },
        organizationId: req.user.organizationId,
      }).select('_id');
      validGroupIds = foundGroups.map((g) => g._id);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const derivedName = name && name.trim() ? name.trim() : normalizedEmail.split('@')[0];

    const created = await User.create({
      name: derivedName,
      email: normalizedEmail,
      mobile,
      passwordHash,
      role,
      status: 'active',
      organizationId: req.user.organizationId,
      groups: validGroupIds,
      mustChangePassword: Boolean(mustChangePassword),
      mfaRequired: Boolean(mfaRequired),
      allowedMfaMethods: Array.isArray(allowedMfaMethods) ? allowedMfaMethods : [],
    });

    await recordAuditEvent({
      category: req.user.role === 'SUPER_ADMIN' ? 'admin_activity' : 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'user',
      targetId: created._id,
      targetLabel: created.email,
      action: 'USER_CREATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { assignedRole: created.role, mfaRequired: created.mfaRequired },
    });

    res.status(201).json({ user: sanitizeUser(created) });
  } catch (err) {
    next(err);
  }
}

async function getUserById(req, res, next) {
  try {
    const target = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    }).populate('groups', 'name code type');

    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (req.user.role === 'ADMIN' && target.role === 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Cannot view Super Admin details from scoped Admin role' });
    }

    res.json({ user: sanitizeUser(target) });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const target = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (req.user.role === 'ADMIN') {
      if (target.role !== 'USER' || (req.body.role && req.body.role !== 'USER')) {
        return res.status(403).json({
          error: 'Only Super Admins can modify privileged administrator roles or accounts',
        });
      }
    }

    const { name, mobile, role, groups, mustChangePassword, mfaRequired, allowedMfaMethods } =
      req.body;

    if (name !== undefined) target.name = name.trim();
    if (mobile !== undefined) target.mobile = mobile;
    if (role !== undefined && req.user.role === 'SUPER_ADMIN') target.role = role;
    if (mustChangePassword !== undefined) target.mustChangePassword = Boolean(mustChangePassword);
    if (mfaRequired !== undefined) target.mfaRequired = Boolean(mfaRequired);
    if (Array.isArray(allowedMfaMethods)) target.allowedMfaMethods = allowedMfaMethods;
    if (Array.isArray(groups)) {
      const foundGroups = await Group.find({
        _id: { $in: groups },
        organizationId: req.user.organizationId,
      }).select('_id');
      target.groups = foundGroups.map((g) => g._id);
    }

    await target.save();

    await recordAuditEvent({
      category: 'admin_activity',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'user',
      targetId: target._id,
      targetLabel: target.email,
      action: 'ADMIN_ACTION',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { operation: 'user_updated', role: target.role },
    });

    res.json({ user: sanitizeUser(target) });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const { status } = req.body;
    const target = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (String(target._id) === String(req.user._id) && status !== 'active') {
      return res.status(400).json({ error: 'You cannot deactivate or suspend your own active account' });
    }

    const policy = await getOrCreatePolicy(req.user.organizationId);
    if (req.user.role === 'ADMIN') {
      if (!policy.adminCapabilities?.adminsCanSuspendUsers) {
        return res.status(403).json({ error: 'Admin user suspension is disabled by policy' });
      }
      if (target.role !== 'USER') {
        return res.status(403).json({ error: 'Scoped Admins can only manage standard User accounts' });
      }
    }

    target.status = status;
    if (status === 'active') {
      target.failedLoginAttempts = 0;
      target.lockUntil = null;
    }
    await target.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'user',
      targetId: target._id,
      targetLabel: target.email,
      action: 'USER_STATUS_UPDATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { newStatus: status },
    });

    res.json({ user: sanitizeUser(target) });
  } catch (err) {
    next(err);
  }
}

async function adminResetPassword(req, res, next) {
  try {
    const { newPassword, mustChangePassword = true } = req.body;
    const target = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (req.user.role === 'ADMIN' && target.role !== 'USER') {
      return res.status(403).json({ error: 'Scoped Admins cannot reset passwords for administrator accounts' });
    }

    const policy = await getOrCreatePolicy(req.user.organizationId);
    const pwdCheck = validatePasswordAgainstPolicy(newPassword, policy);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.errors[0], details: pwdCheck.errors });
    }

    target.passwordHash = await bcrypt.hash(newPassword, 12);
    target.mustChangePassword = Boolean(mustChangePassword);
    target.failedLoginAttempts = 0;
    target.lockUntil = null;
    await target.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'user',
      targetId: target._id,
      targetLabel: target.email,
      action: 'ADMIN_PASSWORD_RESET',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
    });

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  listRecipientDirectory,
  createUser,
  getUserById,
  updateUser,
  updateUserStatus,
  adminResetPassword,
};
