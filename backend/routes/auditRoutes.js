const express = require('express');
const auditController = require('../controllers/auditController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', auditController.listAuditLogs);
router.get('/verify', requireRole('SUPER_ADMIN', 'ADMIN'), auditController.verifyChain);
router.get('/export', requireRole('SUPER_ADMIN', 'ADMIN'), auditController.exportAuditLogs);

module.exports = router;
