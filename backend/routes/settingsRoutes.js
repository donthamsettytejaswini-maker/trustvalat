const express = require('express');
const settingsController = require('../controllers/settingsController');
const { requireAuth, requireRole, requireTrustedWorkstationIfEnforced } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', settingsController.getSettings);
router.patch(
  '/security',
  requireRole('SUPER_ADMIN'),
  requireTrustedWorkstationIfEnforced,
  settingsController.updateSecuritySettings
);
router.patch(
  '/document-policy',
  requireRole('SUPER_ADMIN'),
  requireTrustedWorkstationIfEnforced,
  settingsController.updateDocumentPolicy
);
router.patch(
  '/authentication',
  requireRole('SUPER_ADMIN'),
  requireTrustedWorkstationIfEnforced,
  settingsController.updateAuthenticationPolicy
);

module.exports = router;
