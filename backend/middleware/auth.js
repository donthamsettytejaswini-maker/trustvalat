const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Session = require('../models/Session');
const TrustedDevice = require('../models/TrustedDevice');
const { getOrCreatePolicy, isIpAllowedByPolicy, normalizeIp } = require('../services/policyService');
const { recordAuditEvent } = require('../services/auditService');

function extractToken(req) {
  if (req.cookies && req.cookies.vs_access_token) {
    return { token: req.cookies.vs_access_token, source: 'cookie' };
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), source: 'bearer' };
  }
  return { token: null, source: null };
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) {
    return normalizeIp(String(fwd).split(',')[0]);
  }
  return normalizeIp(req.ip || req.socket?.remoteAddress || '127.0.0.1');
}

async function requireAuth(req, res, next) {
  try {
    const { token, source } = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtAccessSecret);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }

    const session = await Session.findOne({ sessionId: decoded.sessionId });
    if (!session || session.revokedAt || new Date(session.expiresAt) <= new Date()) {
      return res.status(401).json({ error: 'Session is expired or has been revoked' });
    }

    const user = await User.findById(session.userId);
    if (!user || user.status !== 'active') {
      return res.status(403).json({ error: 'Account is inactive, suspended, or locked' });
    }

    // CSRF protection for cookie-authenticated state-changing requests
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (source === 'cookie' && !safeMethods.includes(req.method.toUpperCase())) {
      const csrfHeader = req.headers['x-csrf-token'] || req.cookies.vs_csrf_token_check;
      if (!csrfHeader || csrfHeader !== session.csrfToken) {
        return res.status(403).json({ error: 'Invalid or missing CSRF token' });
      }
    }

    // Check if MFA verification is still pending for this session
    if (user.mfaEnabled && !session.mfaVerified) {
      // Allow only MFA verification and logout endpoints while pending MFA
      const allowedPendingPaths = ['/api/auth/mfa/verify', '/api/auth/logout', '/api/auth/me'];
      if (!allowedPendingPaths.includes(req.baseUrl + req.path) && !allowedPendingPaths.includes(req.originalUrl.split('?')[0])) {
        return res.status(403).json({
          error: 'Multi-factor authentication verification required',
          mfaRequired: true,
        });
      }
    }

    // Check IP Binding Policy
    const clientIp = getClientIp(req);
    const policy = await getOrCreatePolicy(user.organizationId);
    if (!isIpAllowedByPolicy(clientIp, policy, user.role)) {
      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'session',
        targetId: session.sessionId,
        action: 'IP_BINDING_BLOCKED',
        outcome: 'DENIED',
        ipAddress: clientIp,
        userAgent: req.headers['user-agent'] || '',
      });
      return res.status(403).json({ error: 'Access denied by IP Binding Policy' });
    }

    // Update last activity timestamp periodically (every 60s max to avoid write amplification)
    if (Date.now() - new Date(session.lastActivityAt).getTime() > 60_000) {
      session.lastActivityAt = new Date();
      await session.save();
    }

    req.user = user;
    req.session = session;
    req.policy = policy;
    req.clientIp = clientIp;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      await recordAuditEvent({
        category: 'security',
        organizationId: req.user.organizationId,
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'endpoint',
        targetId: req.originalUrl,
        action: 'UNAUTHORIZED_ROLE_ACCESS',
        outcome: 'DENIED',
        ipAddress: req.clientIp || getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        metadata: { requiredRoles: allowedRoles },
      });
      return res.status(403).json({ error: 'Insufficient role permissions for this operation' });
    }
    next();
  };
}

async function requireTrustedWorkstationIfEnforced(req, res, next) {
  try {
    const policy = req.policy || (await getOrCreatePolicy(req.user.organizationId));
    if (
      req.user.role === 'SUPER_ADMIN' &&
      policy.dlpPolicy?.requireTrustedDeviceForSuperAdmin
    ) {
      const deviceFingerprint = req.headers['x-device-fingerprint'] || req.session?.trustedDeviceId;
      const device = await TrustedDevice.findOne({
        userId: req.user._id,
        status: 'active',
        ...(req.session?.trustedDeviceId
          ? { _id: req.session.trustedDeviceId }
          : { deviceFingerprint: String(deviceFingerprint || '') }),
      });

      if (!device) {
        await recordAuditEvent({
          category: 'security',
          organizationId: req.user.organizationId,
          actorId: req.user._id,
          actorEmail: req.user.email,
          actorRole: req.user.role,
          targetType: 'trusted_device',
          action: 'DESKTOP_GATED_ACCESS_DENIED',
          outcome: 'DENIED',
          ipAddress: req.clientIp || getClientIp(req),
        });
        return res.status(403).json({
          error: 'Trusted workstation enrollment required for this Super Admin operation',
          requiresTrustedDevice: true,
        });
      }

      if (
        !req.session.privilegedUntil ||
        new Date(req.session.privilegedUntil) <= new Date()
      ) {
        return res.status(403).json({
          error: 'Privileged step-up verification expired or required',
          requiresStepUp: true,
        });
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  requireAuth,
  requireRole,
  requireTrustedWorkstationIfEnforced,
  getClientIp,
};
