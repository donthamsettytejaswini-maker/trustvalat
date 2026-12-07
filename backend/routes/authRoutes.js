const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { authLimiter, mfaLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');

const router = express.Router();

const signupSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  mobile: z.string().max(30).optional().default(''),
  organizationSlug: z.string().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(false),
  deviceFingerprint: z.string().optional(),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const verifyMfaSchema = z.object({
  code: z.string().optional(),
  recoveryCode: z.string().optional(),
});

const confirmTotpSchema = z.object({
  deviceId: z.string().min(1),
  code: z.string().min(6).max(8),
});

router.post('/signup', authLimiter, validate(signupSchema), authController.signup);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.me);

router.post('/forgot-password', authLimiter, validate(forgotSchema), authController.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetSchema), authController.resetPassword);
router.post('/change-password', requireAuth, validate(changePasswordSchema), authController.changePassword);
router.post('/step-up', requireAuth, authController.stepUpPrivilegedSession);

router.post('/mfa/enroll', requireAuth, authController.enrollTotpStart);
router.post('/mfa/enroll/confirm', requireAuth, validate(confirmTotpSchema), authController.enrollTotpConfirm);
router.post('/mfa/verify', requireAuth, mfaLimiter, validate(verifyMfaSchema), authController.verifyMfa);
router.post('/mfa/disable', requireAuth, authController.disableMfa);

router.post('/webauthn/register/options', requireAuth, authController.webauthnRegisterOptions);
router.post('/webauthn/register/verify', requireAuth, authController.webauthnRegisterVerify);
router.post('/webauthn/auth/options', requireAuth, authController.webauthnAuthOptions);
router.post('/webauthn/auth/verify', requireAuth, mfaLimiter, authController.webauthnAuthVerify);

router.get('/sessions', requireAuth, authController.listSessions);
router.delete('/sessions/:sessionId', requireAuth, authController.revokeSession);

module.exports = router;
