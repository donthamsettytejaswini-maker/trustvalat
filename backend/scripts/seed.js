const bcrypt = require('bcryptjs');
const Organization = require('../models/Organization');
const Group = require('../models/Group');
const User = require('../models/User');
const Document = require('../models/Document');
const Share = require('../models/Share');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const { getOrCreatePolicy } = require('../services/policyService');
const { savePrivateDocumentAsync } = require('../services/storageService');
const { recordAuditEvent } = require('../services/auditService');

async function ensureSeedData() {
  let org = await Organization.findOne({ slug: 'validshield-enterprise' });
  if (!org) {
    org = await Organization.create({
      name: 'ValidShield Enterprise',
      slug: 'validshield-enterprise',
      domain: 'validshield.io',
      industry: 'Enterprise Cybersecurity',
      departments: [
        { name: 'Security Operations', code: 'SECOPS', headEmail: 'superadmin@validshield.io' },
        { name: 'Governance & Compliance', code: 'GRC', headEmail: 'admin@validshield.io' },
        { name: 'Engineering', code: 'ENG', headEmail: 'alice@validshield.io' },
      ],
    });
  }

  await getOrCreatePolicy(org._id);

  let secGroup = await Group.findOne({ organizationId: org._id, code: 'SECOPS' });
  if (!secGroup) {
    secGroup = await Group.create({
      name: 'Security Operations',
      code: 'SECOPS',
      type: 'security_group',
      description: 'Privileged security administration and incident response',
      organizationId: org._id,
      permissions: ['audit:read', 'policy:read'],
    });
  }

  let engGroup = await Group.findOne({ organizationId: org._id, code: 'ENG' });
  if (!engGroup) {
    engGroup = await Group.create({
      name: 'Engineering & Product',
      code: 'ENG',
      type: 'department',
      description: 'Core engineering team',
      organizationId: org._id,
      permissions: ['docs:create', 'docs:share'],
    });
  }

  const usersCount = await User.countDocuments({ organizationId: org._id });
  if (usersCount > 0) {
    return;
  }

  const demoPasswordHash = await bcrypt.hash('ValidShield!2026', 12);

  const superAdmin = await User.create({
    name: 'Elena Vance (Super Admin)',
    email: 'superadmin@validshield.io',
    mobile: '+1-555-0101',
    passwordHash: demoPasswordHash,
    role: 'SUPER_ADMIN',
    status: 'active',
    organizationId: org._id,
    groups: [secGroup._id],
  });

  const admin = await User.create({
    name: 'Marcus Chen (Admin)',
    email: 'admin@validshield.io',
    mobile: '+1-555-0102',
    passwordHash: demoPasswordHash,
    role: 'ADMIN',
    status: 'active',
    organizationId: org._id,
    groups: [secGroup._id],
  });

  const alice = await User.create({
    name: 'Alice Mercer',
    email: 'alice@validshield.io',
    mobile: '+1-555-0103',
    passwordHash: demoPasswordHash,
    role: 'USER',
    status: 'active',
    organizationId: org._id,
    groups: [engGroup._id],
  });

  const bob = await User.create({
    name: 'Bob Rivera',
    email: 'bob@validshield.io',
    mobile: '+1-555-0104',
    passwordHash: demoPasswordHash,
    role: 'USER',
    status: 'active',
    organizationId: org._id,
    groups: [engGroup._id],
  });

  // Create initial sample private documents
  const doc1Buf = Buffer.from(
    'VALIDSHIELD ZERO-TRUST ARCHITECTURE SPECIFICATION\n\nConfidentiality: Confidential\nOwner: Alice Mercer\n\n1. Every document request is authorized server-side in real time.\n2. Access revocation takes effect immediately on the next request.',
    'utf8'
  );
  const stored1 = await savePrivateDocumentAsync(doc1Buf, 'txt', 'text/plain');
  const doc1 = await Document.create({
    title: 'Zero-Trust Architecture Spec 2026',
    originalName: 'zero-trust-architecture-2026.txt',
    description: 'Core security design specification for ValidShield enterprise deployment.',
    storageKey: stored1.storageKey,
    mimeType: 'text/plain',
    extension: 'txt',
    sizeBytes: stored1.sizeBytes,
    checksumSha256: stored1.checksumSha256,
    classification: 'Confidential',
    status: 'Shared',
    isPrivate: true,
    ownerId: alice._id,
    organizationId: org._id,
  });

  const doc2Buf = Buffer.from(
    'BOARD SECURITY AUDIT SUMMARY Q4\n\nClassification: Highly Confidential\nStrictly restricted to authorized recipients.',
    'utf8'
  );
  const stored2 = await savePrivateDocumentAsync(doc2Buf, 'txt', 'text/plain');
  await Document.create({
    title: 'Board Security Audit Summary Q4',
    originalName: 'board-security-audit-q4.txt',
    description: 'Executive compliance briefing and vulnerability posture review.',
    storageKey: stored2.storageKey,
    mimeType: 'text/plain',
    extension: 'txt',
    sizeBytes: stored2.sizeBytes,
    checksumSha256: stored2.checksumSha256,
    classification: 'Highly Confidential',
    status: 'Final',
    isPrivate: true,
    ownerId: superAdmin._id,
    organizationId: org._id,
  });

  await Share.create({
    documentId: doc1._id,
    organizationId: org._id,
    sharedBy: alice._id,
    recipientId: bob._id,
    permission: 'view_only',
    status: 'active',
    notes: 'Shared for engineering security review (View Only).',
  });

  await recordAuditEvent({
    category: 'security',
    organizationId: org._id,
    actorId: superAdmin._id,
    actorEmail: superAdmin.email,
    actorRole: superAdmin.role,
    targetType: 'organization',
    targetId: org._id,
    targetLabel: org.name,
    action: 'SYSTEM_INITIALIZED',
    outcome: 'SUCCESS',
    ipAddress: '127.0.0.1',
  });

  await recordAuditEvent({
    category: 'user_activity',
    organizationId: org._id,
    actorId: alice._id,
    actorEmail: alice.email,
    actorRole: alice.role,
    targetType: 'document',
    targetId: doc1._id,
    targetLabel: doc1.title,
    action: 'DOCUMENT_SHARED',
    outcome: 'SUCCESS',
    ipAddress: '127.0.0.1',
    metadata: { recipientEmail: bob.email, permission: 'view_only' },
  });

  console.log('[ValidShield] Seeded enterprise organization, users, and sample private documents.');
}

if (require.main === module) {
  connectDatabase()
    .then(() => ensureSeedData())
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { ensureSeedData };
