const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const documentController = require('../controllers/documentController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const env = require('../config/env');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.max(env.maxUploadSizeMb, 25) * 1024 * 1024,
  },
});

const shareSchema = z.object({
  recipientEmail: z.string().email().optional(),
  recipientId: z.string().optional(),
  permission: z.enum(['view_only', 'view_and_download']).default('view_only'),
  expiresAt: z.string().nullable().optional(),
  requiresApproval: z.boolean().optional().default(false),
  notes: z.string().max(500).optional().default(''),
});

const updateShareSchema = z.object({
  permission: z.enum(['view_only', 'view_and_download']).optional(),
  expiresAt: z.string().nullable().optional(),
});

const docRequestSchema = z.object({
  requestedTitle: z.string().min(2).max(200),
  reason: z.string().min(3).max(1000),
  requestedPermission: z.enum(['view_only', 'view_and_download']).optional().default('view_only'),
  documentId: z.string().nullable().optional(),
  targetOwnerEmail: z.string().email().optional(),
});

router.use(requireAuth);

router.get('/requests/list', documentController.listDocumentRequests);
router.post('/requests', validate(docRequestSchema), documentController.createDocumentRequest);

router.get('/', documentController.listDocuments);
router.post('/', upload.single('file'), documentController.createOrUploadDocument);
router.get('/:id', documentController.getDocumentById);
router.get('/:id/view', documentController.viewDocument);
router.get('/:id/download', documentController.downloadDocument);
router.delete('/:id', documentController.deleteDocument);

router.get('/:id/shares', documentController.listDocumentShares);
router.post('/:id/shares', validate(shareSchema), documentController.shareDocument);
router.patch('/:id/shares/:shareId', validate(updateShareSchema), documentController.updateDocumentShare);
router.delete('/:id/shares/:shareId', documentController.revokeDocumentShare);

module.exports = router;
