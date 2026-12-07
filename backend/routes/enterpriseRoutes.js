const express = require('express');
const enterpriseController = require('../controllers/enterpriseController');
const { requireAuth, requireRole, requireTrustedWorkstationIfEnforced } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Approvals
router.get('/approvals', enterpriseController.listApprovals);
router.post('/approvals/:id/approve', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res, next) =>
  enterpriseController.decideApproval(req, res, next, 'approved')
);
router.post('/approvals/:id/reject', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res, next) =>
  enterpriseController.decideApproval(req, res, next, 'rejected')
);

// Organizations & Groups
router.get('/organizations', enterpriseController.listOrganizations);
router.post('/organizations', requireRole('SUPER_ADMIN'), enterpriseController.createOrganization);
router.patch('/organizations/:id', requireRole('SUPER_ADMIN'), enterpriseController.updateOrganization);
router.post('/organizations/groups', requireRole('SUPER_ADMIN', 'ADMIN'), enterpriseController.createGroup);

// Certificates & Document Signing
router.get('/signing/certificates', enterpriseController.listCertificates);
router.post('/signing/certificates', enterpriseController.issueCertificate);
router.post('/signing/certificates/:id/revoke', enterpriseController.revokeCertificate);
router.get('/signing/requests', enterpriseController.listSigningRequests);
router.post('/signing/requests', enterpriseController.createSigningRequest);
router.post('/signing/requests/:id/sign', enterpriseController.signDocumentRequest);
router.get('/signing/requests/:id/verify', enterpriseController.verifyDocumentSignature);

// Trusted Devices (Desktop-gated access)
router.get('/trusted-devices', enterpriseController.listTrustedDevices);
router.post('/trusted-devices', enterpriseController.enrollTrustedDevice);
router.delete('/trusted-devices/:id', enterpriseController.revokeTrustedDevice);

// Backups (Super Admin only)
router.get('/backups', requireRole('SUPER_ADMIN'), enterpriseController.listBackups);
router.post(
  '/backups',
  requireRole('SUPER_ADMIN'),
  requireTrustedWorkstationIfEnforced,
  enterpriseController.createBackup
);
router.post('/backups/:id/verify', requireRole('SUPER_ADMIN'), enterpriseController.verifyBackup);
router.post(
  '/backups/:id/restore',
  requireRole('SUPER_ADMIN'),
  requireTrustedWorkstationIfEnforced,
  enterpriseController.restoreBackup
);

module.exports = router;
