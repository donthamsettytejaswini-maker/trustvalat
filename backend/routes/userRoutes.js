const express = require('express');
const { z } = require('zod');
const userController = require('../controllers/userController');
const { requireAuth, requireRole, requireTrustedWorkstationIfEnforced } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createUserSchema = z.object({
  name: z.string().max(120).optional().default(''),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  mobile: z.string().max(30).optional().default(''),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'USER']).optional().default('USER'),
  groups: z.array(z.string()).optional().default([]),
  mustChangePassword: z.boolean().optional().default(true),
  mfaRequired: z.boolean().optional().default(false),
  allowedMfaMethods: z
    .array(z.enum(['totp', 'webauthn', 'desktop_agent', 'mobile_biometric']))
    .optional()
    .default([]),
});

const updateUserSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  mobile: z.string().max(30).optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'USER']).optional(),
  groups: z.array(z.string()).optional(),
  mustChangePassword: z.boolean().optional(),
  mfaRequired: z.boolean().optional(),
  allowedMfaMethods: z
    .array(z.enum(['totp', 'webauthn', 'desktop_agent', 'mobile_biometric']))
    .optional(),
});

const statusSchema = z.object({
  status: z.enum(['active', 'inactive', 'suspended']),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
  mustChangePassword: z.boolean().optional().default(true),
});

router.use(requireAuth);

// Safe directory for any authenticated user to pick registered recipients in their org when sharing
router.get('/directory', userController.listRecipientDirectory);

router.get('/', requireRole('SUPER_ADMIN', 'ADMIN'), userController.listUsers);
router.post(
  '/',
  requireRole('SUPER_ADMIN', 'ADMIN'),
  requireTrustedWorkstationIfEnforced,
  validate(createUserSchema),
  userController.createUser
);
router.get('/:id', requireRole('SUPER_ADMIN', 'ADMIN'), userController.getUserById);
router.patch(
  '/:id',
  requireRole('SUPER_ADMIN', 'ADMIN'),
  requireTrustedWorkstationIfEnforced,
  validate(updateUserSchema),
  userController.updateUser
);
router.patch(
  '/:id/status',
  requireRole('SUPER_ADMIN', 'ADMIN'),
  validate(statusSchema),
  userController.updateUserStatus
);
router.post(
  '/:id/reset-password',
  requireRole('SUPER_ADMIN', 'ADMIN'),
  validate(resetPasswordSchema),
  userController.adminResetPassword
);

module.exports = router;
