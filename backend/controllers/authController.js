const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { authenticator } = require('otplib');
const QRCode = require('qrcode');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require('@simplewebauthn/server');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Session = require('../models/Session');
const MFADevice = require('../models/MFADevice');
const TrustedDevice = require('../models/TrustedDevice');
const {
  encryptText,
  decryptText,
  sha256,
  randomToken,
} = require('../utils/crypto');
const {
  getOrCreatePolicy,
  validatePasswordAgainstPolicy,
  isIpAllowedByPolicy,
} = require('../services/policyService');
const { recordAuditEvent } = require('../services/auditService');
const { getClientIp } = require('../middleware/auth');

// Ephemeral in-memory WebAuthn challenge store (TTL 5 mins)
const webauthnChallenges = new Map();
function setChallenge(key, challenge) {
  webauthnChallenges.set(key, { challenge, expiresAt: Date.now() + 5 * 60 * 1000 });
}
function popChallenge(key) {
  const entry = webauthnChallenges.get(key);
  webauthnChallenges.delete(key);
  if (!entry || entry.expiresAt < Date.now()) return null;
  return entry.challenge;
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    status: user.status,
    organizationId: user.organizationId,
    groups: user.groups,
    assignedCapabilities: user.assignedCapabilities,
    mustChangePassword: user.mustChangePassword,
    mfaEnabled: user.mfaEnabled,
    mfaRequired: user.mfaRequired,
    preferredMfaMethod: user.preferredMfaMethod,
    allowedMfaMethods: user.allowedMfaMethods,
    lastLoginAt: user.lastLoginAt,
    lastLoginIp: user.lastLoginIp,
    createdAt: user.createdAt,
  };
}

function setAuthCookies(res, accessToken, rememberMe, ttlMinutes) {
  const maxAgeMs = (rememberMe ? Math.max(ttlMinutes, 1440) : ttlMinutes) * 60 * 1000;
  res.cookie('vs_access_token', accessToken, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    maxAge: maxAgeMs,
    path: '/',
  });
}

async function createUserSession({
  user,
  req,
  res,
  mfaVerified,
  mfaMethodUsed = 'none',
  rememberMe = false,
  trustedDeviceId = null,
}) {
  const policy = await getOrCreatePolicy(user.organizationId);
  const ttlMinutes = rememberMe
    ? Math.max(policy.authentication?.sessionDurationMinutes || env.sessionTtlMinutes, 1440)
    : policy.authentication?.sessionDurationMinutes || env.sessionTtlMinutes;

  const sessionId = uuidv4();
  const csrfToken = randomToken(24);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  const accessToken = jwt.sign(
    {
      sessionId,
      sub: String(user._id),
      role: user.role,
      orgId: String(user.organizationId),
    },
    env.jwtAccessSecret,
    { expiresIn: `${ttlMinutes}m` }
  );

  const privilegedMinutes = policy.authentication?.privilegedStepUpMinutes || env.privilegedSessionTtlMinutes;
  const session = await Session.create({
    sessionId,
    userId: user._id,
    organizationId: user.organizationId,
    tokenHash: sha256(accessToken),
    csrfToken,
    mfaVerified,
    mfaMethodUsed,
    privilegedUntil: mfaVerified ? new Date(Date.now() + privilegedMinutes * 60 * 1000) : null,
    trustedDeviceId,
    ipAddress: getClientIp(req),
    userAgent: req.headers['user-agent'] || '',
    rememberMe,
    expiresAt,
  });

  setAuthCookies(res, accessToken, rememberMe, ttlMinutes);
  return { session, accessToken, csrfToken };
}

async function signup(req, res, next) {
  try {
    const { name, email, password, mobile, organizationSlug } = req.body;
    const normalizedEmail = String(email).toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    let org = null;
    if (organizationSlug) {
      org = await Organization.findOne({ slug: String(organizationSlug).toLowerCase().trim() });
    }
    if (!org) {
      org = await Organization.findOne({ slug: 'validshield-enterprise' });
    }
    if (!org) {
      org = await Organization.create({
        name: 'ValidShield Enterprise',
        slug: 'validshield-enterprise',
        domain: 'validshield.io',
      });
    }

    const policy = await getOrCreatePolicy(org._id);
    const pwdCheck = validatePasswordAgainstPolicy(password, policy);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.errors[0], details: pwdCheck.errors });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    // Security rule: public signup ALWAYS creates a standard USER. Never honor role from body.
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      mobile: mobile || '',
      passwordHash,
      role: 'USER',
      status: 'active',
      organizationId: org._id,
      mfaRequired: Boolean(policy.authentication?.requireMfaForUser),
    });

    const { session, accessToken, csrfToken } = await createUserSession({
      user,
      req,
      res,
      mfaVerified: true,
      mfaMethodUsed: 'password',
    });

    user.lastLoginAt = new Date();
    user.lastLoginIp = getClientIp(req);
    await user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: org._id,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'user',
      targetId: user._id,
      targetLabel: user.email,
      action: 'USER_REGISTERED',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'] || '',
    });

    res.status(201).json({
      user: sanitizeUser(user),
      organization: org,
      csrfToken,
      accessToken,
      sessionId: session.sessionId,
      mfaRequired: false,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password, rememberMe = false, deviceFingerprint } = req.body;
    const normalizedEmail = String(email).toLowerCase().trim();
    const clientIp = getClientIp(req);

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      await recordAuditEvent({
        category: 'security',
        actorEmail: normalizedEmail,
        actorRole: 'ANONYMOUS',
        targetType: 'auth',
        targetLabel: normalizedEmail,
        action: 'LOGIN_FAILED',
        outcome: 'FAILURE',
        ipAddress: clientIp,
        userAgent: req.headers['user-agent'] || '',
        metadata: { reason: 'unknown_email' },
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const policy = await getOrCreatePolicy(user.organizationId);

    // Check IP Binding Policy before issuing session
    if (!isIpAllowedByPolicy(clientIp, policy, user.role)) {
      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'auth',
        targetId: user._id,
        action: 'IP_BINDING_BLOCKED',
        outcome: 'DENIED',
        ipAddress: clientIp,
      });
      return res.status(403).json({ error: 'Login blocked by IP Binding Policy' });
    }

    if (user.status === 'inactive' || user.status === 'suspended') {
      return res.status(403).json({ error: `Account is ${user.status}. Contact your administrator.` });
    }

    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      const minutesLeft = Math.ceil((new Date(user.lockUntil).getTime() - Date.now()) / 60000);
      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'auth',
        targetId: user._id,
        action: 'LOGIN_LOCKED_OUT',
        outcome: 'DENIED',
        ipAddress: clientIp,
      });
      return res.status(423).json({
        error: `Account temporarily locked due to failed attempts. Try again in ${minutesLeft} minute(s).`,
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      user.failedLoginAttempts += 1;
      const maxAttempts = policy.authentication?.maxFailedLoginAttempts || env.maxFailedLogins;
      const lockMinutes = policy.authentication?.lockoutDurationMinutes || env.lockoutMinutes;

      if (user.failedLoginAttempts >= maxAttempts) {
        user.lockUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
      }
      await user.save();

      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'auth',
        targetId: user._id,
        targetLabel: user.email,
        action: 'LOGIN_FAILED',
        outcome: 'FAILURE',
        ipAddress: clientIp,
        userAgent: req.headers['user-agent'] || '',
        metadata: { failedAttempts: user.failedLoginAttempts },
      });

      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Reset failed counter
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    let trustedDeviceId = null;
    if (deviceFingerprint) {
      const td = await TrustedDevice.findOne({
        userId: user._id,
        deviceFingerprint: String(deviceFingerprint),
        status: 'active',
      });
      if (td) trustedDeviceId = td._id;
    }

    const activeMfaDevices = await MFADevice.find({ userId: user._id, status: 'active' }).lean();
    const needsMfaVerification = Boolean(user.mfaEnabled && activeMfaDevices.length > 0);

    const { session, accessToken, csrfToken } = await createUserSession({
      user,
      req,
      res,
      mfaVerified: !needsMfaVerification,
      mfaMethodUsed: needsMfaVerification ? 'pending' : 'password',
      rememberMe,
      trustedDeviceId,
    });

    if (!needsMfaVerification) {
      user.lastLoginAt = new Date();
      user.lastLoginIp = clientIp;
    }
    await user.save();

    const org = await Organization.findById(user.organizationId);

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'session',
      targetId: session.sessionId,
      targetLabel: user.email,
      action: needsMfaVerification ? 'LOGIN_MFA_CHALLENGE' : 'LOGIN_SUCCESS',
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      userAgent: req.headers['user-agent'] || '',
    });

    if (!needsMfaVerification) {
      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'session',
        targetId: session.sessionId,
        action: 'SESSION_OPENED',
        outcome: 'SUCCESS',
        ipAddress: clientIp,
      });
    }

    return res.json({
      mfaRequired: needsMfaVerification,
      mfaMethods: activeMfaDevices.map((d) => ({
        id: d._id,
        type: d.type,
        label: d.label,
      })),
      preferredMfaMethod: user.preferredMfaMethod,
      mustChangePassword: user.mustChangePassword,
      user: sanitizeUser(user),
      organization: org,
      csrfToken,
      accessToken,
      sessionId: session.sessionId,
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.session) {
      req.session.revokedAt = new Date();
      req.session.revokedReason = 'User logout';
      await req.session.save();

      await recordAuditEvent({
        category: 'security',
        organizationId: req.user.organizationId,
        actorId: req.user._id,
        actorEmail: req.user.email,
        actorRole: req.user.role,
        targetType: 'session',
        targetId: req.session.sessionId,
        action: 'SESSION_CLOSED',
        outcome: 'SUCCESS',
        ipAddress: req.clientIp || getClientIp(req),
      });
    }

    res.clearCookie('vs_access_token', { path: '/' });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const org = await Organization.findById(req.user.organizationId).lean();
    const mfaDevices = await MFADevice.find({ userId: req.user._id, status: 'active' })
      .select('-encryptedSecret')
      .lean();

    res.json({
      user: sanitizeUser(req.user),
      organization: org,
      csrfToken: req.session.csrfToken,
      session: {
        sessionId: req.session.sessionId,
        mfaVerified: req.session.mfaVerified,
        mfaMethodUsed: req.session.mfaMethodUsed,
        privilegedUntil: req.session.privilegedUntil,
        expiresAt: req.session.expiresAt,
      },
      mfaDevices,
    });
  } catch (err) {
    next(err);
  }
}

async function enrollTotpStart(req, res, next) {
  try {
    const { label = 'Google Authenticator' } = req.body || {};
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(req.user.email, 'ValidShield', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    // Replace any unconfirmed pending TOTP device for this user
    await MFADevice.deleteMany({ userId: req.user._id, type: 'totp', status: 'pending' });

    const device = await MFADevice.create({
      userId: req.user._id,
      type: 'totp',
      label,
      status: 'pending',
      encryptedSecret: encryptText(secret),
    });

    res.json({
      deviceId: device._id,
      qrCodeDataUrl,
      manualSecret: secret,
      otpauthUrl,
    });
  } catch (err) {
    next(err);
  }
}

async function enrollTotpConfirm(req, res, next) {
  try {
    const { deviceId, code } = req.body;
    const device = await MFADevice.findOne({
      _id: deviceId,
      userId: req.user._id,
      type: 'totp',
    }).select('+encryptedSecret');

    if (!device || !device.encryptedSecret) {
      return res.status(404).json({ error: 'Pending TOTP enrollment not found' });
    }

    const secret = decryptText(device.encryptedSecret);
    const isValid = authenticator.check(String(code).trim(), secret);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid 6-digit authenticator code' });
    }

    device.status = 'active';
    device.lastVerifiedAt = new Date();
    await device.save();

    // Generate recovery codes once
    const policy = await getOrCreatePolicy(req.user.organizationId);
    const count = policy.authentication?.recoveryCodesCount || 8;
    const recoveryCodes = Array.from({ length: count }, () =>
      `${randomToken(2).toUpperCase()}-${randomToken(2).toUpperCase()}`
    );
    const recoveryHashes = recoveryCodes.map((c) => sha256(c));

    req.user.mfaEnabled = true;
    req.user.preferredMfaMethod = 'totp';
    if (!req.user.allowedMfaMethods.includes('totp')) {
      req.user.allowedMfaMethods.push('totp');
    }
    req.user.recoveryCodesHash = recoveryHashes;
    await req.user.save();

    req.session.mfaVerified = true;
    req.session.mfaMethodUsed = 'totp';
    await req.session.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'mfa_device',
      targetId: device._id,
      targetLabel: device.label,
      action: 'MFA_ENABLED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
      metadata: { method: 'totp' },
    });

    res.json({
      message: 'TOTP authenticator enabled',
      recoveryCodes,
      user: sanitizeUser(req.user),
    });
  } catch (err) {
    next(err);
  }
}

async function verifyMfa(req, res, next) {
  try {
    const { code, recoveryCode } = req.body;
    const clientIp = req.clientIp || getClientIp(req);
    const user = await User.findById(req.user._id).select('+recoveryCodesHash');

    let verified = false;
    let methodUsed = 'totp';

    if (recoveryCode) {
      const normalized = String(recoveryCode).trim().toUpperCase();
      const hashed = sha256(normalized);
      const idx = (user.recoveryCodesHash || []).indexOf(hashed);
      if (idx !== -1) {
        user.recoveryCodesHash.splice(idx, 1);
        await user.save();
        verified = true;
        methodUsed = 'recovery_code';
      }
    } else if (code) {
      const totpDevices = await MFADevice.find({
        userId: user._id,
        type: 'totp',
        status: 'active',
      }).select('+encryptedSecret');

      for (const dev of totpDevices) {
        const secret = decryptText(dev.encryptedSecret);
        if (authenticator.check(String(code).trim(), secret)) {
          dev.lastVerifiedAt = new Date();
          await dev.save();
          verified = true;
          methodUsed = 'totp';
          break;
        }
      }
    }

    if (!verified) {
      await recordAuditEvent({
        category: 'security',
        organizationId: user.organizationId,
        actorId: user._id,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: 'mfa',
        action: 'MFA_VERIFICATION_FAILED',
        outcome: 'FAILURE',
        ipAddress: clientIp,
      });
      return res.status(401).json({ error: 'Invalid MFA verification code' });
    }

    const policy = await getOrCreatePolicy(user.organizationId);
    const privMinutes = policy.authentication?.privilegedStepUpMinutes || env.privilegedSessionTtlMinutes;

    req.session.mfaVerified = true;
    req.session.mfaMethodUsed = methodUsed;
    req.session.privilegedUntil = new Date(Date.now() + privMinutes * 60 * 1000);
    await req.session.save();

    user.lastLoginAt = new Date();
    user.lastLoginIp = clientIp;
    await user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'session',
      targetId: req.session.sessionId,
      action: 'MFA_VERIFIED',
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: { method: methodUsed },
    });

    res.json({
      verified: true,
      methodUsed,
      user: sanitizeUser(user),
      csrfToken: req.session.csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

async function webauthnRegisterOptions(req, res, next) {
  try {
    const existing = await MFADevice.find({
      userId: req.user._id,
      type: 'webauthn',
      status: 'active',
    });

    const options = await generateRegistrationOptions({
      rpName: env.rpName,
      rpID: env.rpId,
      userName: req.user.email,
      userDisplayName: req.user.name,
      attestationType: 'none',
      excludeCredentials: existing.map((d) => ({
        id: d.credentialId,
        transports: d.transports || [],
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    setChallenge(`reg:${req.user._id}`, options.challenge);
    res.json(options);
  } catch (err) {
    next(err);
  }
}

async function webauthnRegisterVerify(req, res, next) {
  try {
    const { response, label = 'FIDO2 Security Key / Passkey' } = req.body;
    const expectedChallenge = popChallenge(`reg:${req.user._id}`);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'Registration challenge expired or missing' });
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: env.rpOrigin,
      expectedRPID: env.rpId,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ error: 'Passkey verification failed' });
    }

    const { credential } = verification.registrationInfo;

    const device = await MFADevice.create({
      userId: req.user._id,
      type: 'webauthn',
      label,
      status: 'active',
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: credential.transports || [],
      lastVerifiedAt: new Date(),
    });

    req.user.mfaEnabled = true;
    if (!req.user.allowedMfaMethods.includes('webauthn')) {
      req.user.allowedMfaMethods.push('webauthn');
    }
    if (req.user.preferredMfaMethod === 'none') {
      req.user.preferredMfaMethod = 'webauthn';
    }
    await req.user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'mfa_device',
      targetId: device._id,
      targetLabel: label,
      action: 'WEBAUTHN_PASSKEY_ENROLLED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
    });

    res.json({ verified: true, deviceId: device._id, user: sanitizeUser(req.user) });
  } catch (err) {
    next(err);
  }
}

async function webauthnAuthOptions(req, res, next) {
  try {
    const devices = await MFADevice.find({
      userId: req.user._id,
      type: 'webauthn',
      status: 'active',
    });

    if (devices.length === 0) {
      return res.status(400).json({ error: 'No WebAuthn passkeys registered for this user' });
    }

    const options = await generateAuthenticationOptions({
      rpID: env.rpId,
      allowCredentials: devices.map((d) => ({
        id: d.credentialId,
        transports: d.transports || [],
      })),
      userVerification: 'preferred',
    });

    setChallenge(`auth:${req.user._id}`, options.challenge);
    res.json(options);
  } catch (err) {
    next(err);
  }
}

async function webauthnAuthVerify(req, res, next) {
  try {
    const { response } = req.body;
    const expectedChallenge = popChallenge(`auth:${req.user._id}`);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'Authentication challenge expired or missing' });
    }

    const device = await MFADevice.findOne({
      userId: req.user._id,
      type: 'webauthn',
      status: 'active',
      credentialId: response.id,
    });

    if (!device) {
      return res.status(404).json({ error: 'Passkey credential not recognized' });
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: env.rpOrigin,
      expectedRPID: env.rpId,
      credential: {
        id: device.credentialId,
        publicKey: new Uint8Array(Buffer.from(device.publicKey, 'base64url')),
        counter: device.counter,
        transports: device.transports || [],
      },
    });

    if (!verification.verified) {
      return res.status(401).json({ error: 'Passkey authentication failed' });
    }

    device.counter = verification.authenticationInfo.newCounter;
    device.lastVerifiedAt = new Date();
    await device.save();

    const policy = await getOrCreatePolicy(req.user.organizationId);
    const privMinutes = policy.authentication?.privilegedStepUpMinutes || env.privilegedSessionTtlMinutes;

    req.session.mfaVerified = true;
    req.session.mfaMethodUsed = 'webauthn';
    req.session.privilegedUntil = new Date(Date.now() + privMinutes * 60 * 1000);
    await req.session.save();

    req.user.lastLoginAt = new Date();
    req.user.lastLoginIp = req.clientIp || getClientIp(req);
    await req.user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'session',
      targetId: req.session.sessionId,
      action: 'MFA_VERIFIED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
      metadata: { method: 'webauthn' },
    });

    res.json({ verified: true, methodUsed: 'webauthn', user: sanitizeUser(req.user) });
  } catch (err) {
    next(err);
  }
}

async function disableMfa(req, res, next) {
  try {
    const { password, deviceId } = req.body || {};
    const user = await User.findById(req.user._id).select('+passwordHash');

    if (password) {
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid password confirmation' });
      }
    }

    if (deviceId) {
      await MFADevice.updateOne(
        { _id: deviceId, userId: user._id },
        { $set: { status: 'revoked' } }
      );
      const remaining = await MFADevice.countDocuments({ userId: user._id, status: 'active' });
      if (remaining === 0) {
        user.mfaEnabled = false;
        user.preferredMfaMethod = 'none';
      }
    } else {
      await MFADevice.updateMany({ userId: user._id }, { $set: { status: 'revoked' } });
      user.mfaEnabled = false;
      user.preferredMfaMethod = 'none';
      user.allowedMfaMethods = [];
    }

    await user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'user',
      targetId: user._id,
      action: 'MFA_DISABLED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
    });

    res.json({ message: 'MFA configuration updated', user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function stepUpPrivilegedSession(req, res, next) {
  try {
    const { password, totpCode } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');

    const pwdOk = await bcrypt.compare(password || '', user.passwordHash);
    if (!pwdOk) {
      return res.status(401).json({ error: 'Password verification failed for step-up' });
    }

    if (user.mfaEnabled) {
      const totpDevices = await MFADevice.find({
        userId: user._id,
        type: 'totp',
        status: 'active',
      }).select('+encryptedSecret');

      if (totpDevices.length > 0) {
        let codeOk = false;
        for (const d of totpDevices) {
          if (authenticator.check(String(totpCode || '').trim(), decryptText(d.encryptedSecret))) {
            codeOk = true;
            break;
          }
        }
        if (!codeOk) {
          return res.status(401).json({ error: 'Valid TOTP code required for privileged step-up' });
        }
      }
    }

    const policy = await getOrCreatePolicy(user.organizationId);
    const privMinutes = policy.authentication?.privilegedStepUpMinutes || env.privilegedSessionTtlMinutes;
    req.session.privilegedUntil = new Date(Date.now() + privMinutes * 60 * 1000);
    await req.session.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'session',
      targetId: req.session.sessionId,
      action: 'PRIVILEGED_STEP_UP_GRANTED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
    });

    res.json({
      privilegedUntil: req.session.privilegedUntil,
      message: `Privileged step-up active for ${privMinutes} minutes`,
    });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      // Never leak whether email exists
      return res.json({ message: 'If an account exists, password reset instructions have been issued.' });
    }

    const resetToken = randomToken(24);
    user.passwordResetTokenHash = sha256(resetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'user',
      targetId: user._id,
      action: 'PASSWORD_RESET_REQUESTED',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
    });

    res.json({
      message: 'If an account exists, password reset instructions have been issued.',
      // Expose token only in non-production environments for automated testing & local verification
      ...(env.nodeEnv !== 'production' ? { devResetToken: resetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const user = await User.findOne({
      passwordResetTokenHash: sha256(String(token)),
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired password reset token' });
    }

    const policy = await getOrCreatePolicy(user.organizationId);
    const pwdCheck = validatePasswordAgainstPolicy(newPassword, policy);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.errors[0], details: pwdCheck.errors });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    user.mustChangePassword = false;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.passwordUpdatedAt = new Date();
    await user.save();

    // Revoke all active sessions on password reset
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'Password reset' } }
    );

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'user',
      targetId: user._id,
      action: 'PASSWORD_RESET_COMPLETED',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Password updated successfully. Please log in with your new password.' });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const policy = await getOrCreatePolicy(user.organizationId);
    const pwdCheck = validatePasswordAgainstPolicy(newPassword, policy);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.errors[0], details: pwdCheck.errors });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    user.passwordUpdatedAt = new Date();
    await user.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: user.organizationId,
      actorId: user._id,
      actorEmail: user.email,
      actorRole: user.role,
      targetType: 'user',
      targetId: user._id,
      action: 'PASSWORD_CHANGED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
    });

    res.json({ message: 'Password updated successfully', user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function listSessions(req, res, next) {
  try {
    const sessions = await Session.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.json({
      sessions: sessions.map((s) => ({
        sessionId: s.sessionId,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        mfaVerified: s.mfaVerified,
        mfaMethodUsed: s.mfaMethodUsed,
        isCurrent: s.sessionId === req.session.sessionId,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
        revokedReason: s.revokedReason,
        lastActivityAt: s.lastActivityAt,
        createdAt: s.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function revokeSession(req, res, next) {
  try {
    const { sessionId } = req.params;
    const session = await Session.findOne({ sessionId });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const canRevoke =
      String(session.userId) === String(req.user._id) ||
      (req.user.role === 'SUPER_ADMIN' &&
        String(session.organizationId) === String(req.user.organizationId));

    if (!canRevoke) {
      return res.status(403).json({ error: 'Cannot revoke another user session' });
    }

    session.revokedAt = new Date();
    session.revokedReason = `Revoked by ${req.user.email}`;
    await session.save();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'session',
      targetId: session.sessionId,
      action: 'SESSION_REVOKED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp || getClientIp(req),
    });

    res.json({ message: 'Session revoked immediately' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  signup,
  login,
  logout,
  me,
  enrollTotpStart,
  enrollTotpConfirm,
  verifyMfa,
  webauthnRegisterOptions,
  webauthnRegisterVerify,
  webauthnAuthOptions,
  webauthnAuthVerify,
  disableMfa,
  stepUpPrivilegedSession,
  forgotPassword,
  resetPassword,
  changePassword,
  listSessions,
  revokeSession,
  sanitizeUser,
};
