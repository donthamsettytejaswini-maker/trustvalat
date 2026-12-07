const { getOrCreatePolicy } = require('../services/policyService');
const { recordAuditEvent } = require('../services/auditService');

async function getSettings(req, res, next) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    res.json({ policy });
  } catch (err) {
    next(err);
  }
}

async function updateAuthenticationPolicy(req, res, next) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    Object.assign(policy.authentication, req.body);
    policy.updatedBy = req.user._id;
    await policy.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'security_policy',
      targetId: policy._id,
      targetLabel: 'Authentication Policy',
      action: 'SECURITY_POLICY_UPDATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { section: 'authentication' },
    });

    res.json({ policy });
  } catch (err) {
    next(err);
  }
}

async function updateDocumentPolicy(req, res, next) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    Object.assign(policy.documentPolicy, req.body);
    policy.updatedBy = req.user._id;
    await policy.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'security_policy',
      targetId: policy._id,
      targetLabel: 'Document & Editor Hub Policy',
      action: 'SECURITY_POLICY_UPDATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { section: 'documentPolicy' },
    });

    res.json({ policy });
  } catch (err) {
    next(err);
  }
}

async function updateSecuritySettings(req, res, next) {
  try {
    const policy = await getOrCreatePolicy(req.user.organizationId);
    const sections = ['dlpPolicy', 'facePolicy', 'adminCapabilities', 'ipBindingPolicy', 'signingPrintLayout'];

    for (const sec of sections) {
      if (req.body[sec] && typeof req.body[sec] === 'object') {
        Object.assign(policy[sec], req.body[sec]);
      }
    }
    policy.updatedBy = req.user._id;
    await policy.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'security_policy',
      targetId: policy._id,
      targetLabel: 'System Security Policy',
      action: 'SECURITY_POLICY_UPDATED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { updatedSections: Object.keys(req.body || {}) },
    });

    res.json({ policy });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSettings,
  updateAuthenticationPolicy,
  updateDocumentPolicy,
  updateSecuritySettings,
};
