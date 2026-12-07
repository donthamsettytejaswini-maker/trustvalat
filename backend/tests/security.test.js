process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/validshield_test_suite';
process.env.STORAGE_ROOT = './storage/test_suite_tmp';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');

const { describe, it, expect, beforeAll, afterAll } = globalThis;
const mongoose = require('mongoose');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const { createApp } = require('../app');
const Organization = require('../models/Organization');
const User = require('../models/User');
const Document = require('../models/Document');
const Share = require('../models/Share');
const AuditLog = require('../models/AuditLog');
const Session = require('../models/Session');
const SecurityPolicy = require('../models/SecurityPolicy');
const { verifyAuditChain } = require('../services/auditService');

let app;
let orgA;
let orgB;
let superAdmin;
let adminUser;
let alice;
let bob;
let charlieOrgB;

let superAdminToken;
let adminToken;
let aliceToken;
let bobToken;
let charlieToken;

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return {
    token: res.body.accessToken,
    csrfToken: res.body.csrfToken,
    cookies: res.headers['set-cookie'],
    sessionId: res.body.sessionId,
  };
}

describe('ValidShield Zero-Trust Enterprise Security Suite', () => {
  beforeAll(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();

    app = createApp();

    orgA = await Organization.create({
      name: 'Org Alpha',
      slug: 'org-alpha',
      domain: 'alpha.io',
    });
    orgB = await Organization.create({
      name: 'Org Beta',
      slug: 'org-beta',
      domain: 'beta.io',
    });

    const pwdHash = await bcrypt.hash('ValidShield!2026', 10);

    superAdmin = await User.create({
      name: 'Super Admin Alpha',
      email: 'superadmin@alpha.io',
      passwordHash: pwdHash,
      role: 'SUPER_ADMIN',
      status: 'active',
      organizationId: orgA._id,
    });

    adminUser = await User.create({
      name: 'Admin Alpha',
      email: 'admin@alpha.io',
      passwordHash: pwdHash,
      role: 'ADMIN',
      status: 'active',
      organizationId: orgA._id,
    });

    alice = await User.create({
      name: 'Alice Alpha',
      email: 'alice@alpha.io',
      passwordHash: pwdHash,
      role: 'USER',
      status: 'active',
      organizationId: orgA._id,
    });

    bob = await User.create({
      name: 'Bob Alpha',
      email: 'bob@alpha.io',
      passwordHash: pwdHash,
      role: 'USER',
      status: 'active',
      organizationId: orgA._id,
    });

    charlieOrgB = await User.create({
      name: 'Charlie Beta',
      email: 'charlie@beta.io',
      passwordHash: pwdHash,
      role: 'SUPER_ADMIN',
      status: 'active',
      organizationId: orgB._id,
    });

    superAdminToken = (await loginAs('superadmin@alpha.io', 'ValidShield!2026')).token;
    adminToken = (await loginAs('admin@alpha.io', 'ValidShield!2026')).token;
    aliceToken = (await loginAs('alice@alpha.io', 'ValidShield!2026')).token;
    bobToken = (await loginAs('bob@alpha.io', 'ValidShield!2026')).token;
    charlieToken = (await loginAs('charlie@beta.io', 'ValidShield!2026')).token;
  });

  afterAll(async () => {
    await disconnectDatabase();
    const tmpDir = path.resolve(__dirname, '..', 'storage', 'test_suite_tmp');
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('1. Unauthorized login: rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/documents');
    expect(res.status).toBe(401);

    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);
  });

  it('2. Invalid authentication: rejects bad passwords and forged JWT tokens', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@alpha.io', password: 'WrongPassword!1' });
    expect(badLogin.status).toBe(401);

    const forged = await request(app)
      .get('/api/documents')
      .set('Authorization', 'Bearer forged.jwt.token');
    expect(forged.status).toBe(401);
  });

  it('3. Unauthorized user creation: normal USER cannot create users via /api/users', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'Rogue User',
        email: 'rogue@alpha.io',
        password: 'ValidShield!2026',
        role: 'USER',
      });
    expect(res.status).toBe(403);
  });

  it('4. Role escalation prevention: signup ignores role=SUPER_ADMIN & Admin cannot create ADMIN/SUPER_ADMIN', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Escalation Attempt',
      email: 'escalate@alpha.io',
      password: 'ValidShield!2026',
      role: 'SUPER_ADMIN',
      organizationSlug: 'org-alpha',
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.role).toBe('USER');

    const adminEscalate = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Illegal Admin',
        email: 'illegal-admin@alpha.io',
        password: 'ValidShield!2026',
        role: 'SUPER_ADMIN',
      });
    expect(adminEscalate.status).toBe(403);
  });

  let aliceDocId;
  let aliceShareId;

  it('5. Private document access prevention & 17. Secure file upload validation', async () => {
    // Reject disallowed executable upload
    const badUpload = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${aliceToken}`)
      .attach('file', Buffer.from('malicious'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      });
    expect(badUpload.status).toBe(400);

    // Upload valid confidential PDF by Alice
    const uploadRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${aliceToken}`)
      .field('title', 'Alice Confidential M&A Plan')
      .field('classification', 'Confidential')
      .attach('file', Buffer.from('%PDF-1.4\nConfidential M&A Plan Content'), {
        filename: 'ma-plan.pdf',
        contentType: 'application/pdf',
      });

    expect(uploadRes.status).toBe(201);
    aliceDocId = uploadRes.body.document.id;
    expect(uploadRes.body.document.isPrivate).toBe(true);

    // Bob cannot view or fetch Alice's private document before sharing
    const bobView = await request(app)
      .get(`/api/documents/${aliceDocId}/view`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobView.status).toBe(403);

    const bobMeta = await request(app)
      .get(`/api/documents/${aliceDocId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobMeta.status).toBe(403);
  });

  it('6. Unauthorized document downloads & 7. View-only permission enforcement', async () => {
    // Alice shares with Bob as view_only
    const shareRes = await request(app)
      .post(`/api/documents/${aliceDocId}/shares`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        recipientEmail: 'bob@alpha.io',
        permission: 'view_only',
      });
    expect(shareRes.status).toBe(201);
    aliceShareId = shareRes.body.share._id;

    // Bob CAN view
    const bobView = await request(app)
      .get(`/api/documents/${aliceDocId}/view`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobView.status).toBe(200);
    expect(bobView.headers['cache-control']).toContain('no-store');

    // Bob CANNOT download while permission is view_only
    const bobDownload = await request(app)
      .get(`/api/documents/${aliceDocId}/download`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobDownload.status).toBe(403);
  });

  it('8. Immediate access revocation: Bob loses access immediately when Alice revokes share', async () => {
    const revokeRes = await request(app)
      .delete(`/api/documents/${aliceDocId}/shares/${aliceShareId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(revokeRes.status).toBe(200);

    // Next request from Bob is immediately rejected
    const bobViewAfter = await request(app)
      .get(`/api/documents/${aliceDocId}/view`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobViewAfter.status).toBe(403);
  });

  it('9. Session invalidation: revoked session token is rejected immediately', async () => {
    const tempLogin = await loginAs('bob@alpha.io', 'ValidShield!2026');
    const beforeLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempLogin.token}`);
    expect(beforeLogout.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tempLogin.token}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempLogin.token}`);
    expect(afterLogout.status).toBe(401);
  });

  it('10. MFA verification: TOTP enrollment, challenge gating, and valid verification', async () => {
    const startRes = await request(app)
      .post('/api/auth/mfa/enroll')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ label: 'Alice Authenticator' });
    expect(startRes.status).toBe(200);
    const { deviceId, manualSecret } = startRes.body;

    const validCode = authenticator.generate(manualSecret);
    const confirmRes = await request(app)
      .post('/api/auth/mfa/enroll/confirm')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ deviceId, code: validCode });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.recoveryCodes.length).toBeGreaterThanOrEqual(4);

    // New login requires MFA
    const mfaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@alpha.io', password: 'ValidShield!2026' });
    expect(mfaLogin.status).toBe(200);
    expect(mfaLogin.body.mfaRequired).toBe(true);

    const pendingToken = mfaLogin.body.accessToken;
    // Pending MFA session cannot access documents yet
    const gatedDocs = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(gatedDocs.status).toBe(403);

    // Invalid MFA fails
    const badMfa = await request(app)
      .post('/api/auth/mfa/verify')
      .set('Authorization', `Bearer ${pendingToken}`)
      .send({ code: '000000' });
    expect(badMfa.status).toBe(401);

    // Valid TOTP succeeds and unlocks session
    const nextCode = authenticator.generate(manualSecret);
    const goodMfa = await request(app)
      .post('/api/auth/mfa/verify')
      .set('Authorization', `Bearer ${pendingToken}`)
      .send({ code: nextCode });
    expect(goodMfa.status).toBe(200);
    expect(goodMfa.body.verified).toBe(true);

    const unlockedDocs = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(unlockedDocs.status).toBe(200);
  });

  it('11. Unauthorized settings modification & 12. Unauthorized administrative actions', async () => {
    const userSettingsPatch = await request(app)
      .patch('/api/settings/authentication')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ minPasswordLength: 4 });
    expect(userSettingsPatch.status).toBe(403);

    const adminSettingsPatch = await request(app)
      .patch('/api/settings/security')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ipBindingPolicy: { enabled: false } });
    expect(adminSettingsPatch.status).toBe(403);

    const adminBackup = await request(app)
      .post('/api/backups')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBackup.status).toBe(403);

    const superAdminPolicy = await request(app)
      .patch('/api/settings/authentication')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ minPasswordLength: 10 });
    expect(superAdminPolicy.status).toBe(200);
  });

  it('13. Audit event generation, 14. Audit hash-chain verification, & 15. Audit modification prevention', async () => {
    const verifyRes = await request(app)
      .get('/api/audit-logs/verify')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.valid).toBe(true);
    expect(verifyRes.body.totalEventsChecked).toBeGreaterThan(5);

    // Application-layer mutation guard rejects updates/deletes on AuditLog
    await expect(
      AuditLog.updateOne({ sequence: 1 }, { $set: { action: 'TAMPERED' } })
    ).rejects.toThrow(/append-only/i);
    await expect(AuditLog.deleteOne({ sequence: 1 })).rejects.toThrow(/append-only/i);

    // Also verify direct verification service catches DB-level tampering if bypassed via raw collection
    const firstLog = await AuditLog.findOne({ sequence: 1 }).lean();
    await AuditLog.collection.updateOne({ _id: firstLog._id }, { $set: { action: 'RAW_TAMPERED' } });
    const tamperCheck = await verifyAuditChain();
    expect(tamperCheck.valid).toBe(false);
    expect(tamperCheck.anomalies.length).toBeGreaterThan(0);

    // Restore original action so subsequent tests stay clean
    await AuditLog.collection.updateOne({ _id: firstLog._id }, { $set: { action: firstLog.action } });
    const restoredCheck = await verifyAuditChain();
    expect(restoredCheck.valid).toBe(true);
  });

  it('16. Organization isolation: Super Admin of Org B cannot read or share Org A documents', async () => {
    const crossOrgView = await request(app)
      .get(`/api/documents/${aliceDocId}/view`)
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(crossOrgView.status).toBe(403);

    const crossOrgShare = await request(app)
      .post(`/api/documents/${aliceDocId}/shares`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ recipientEmail: 'charlie@beta.io', permission: 'view_only' });
    expect(crossOrgShare.status).toBe(403);

    // Search in Org B never returns Org A document
    const searchOrgB = await request(app)
      .get('/api/search?q=Confidential')
      .set('Authorization', `Bearer ${charlieToken}`);
    expect(searchOrgB.status).toBe(200);
    expect(searchOrgB.body.documents.length).toBe(0);
  });

  it('18. Document ownership enforcement: Bob cannot delete or re-share Alice document', async () => {
    const bobShareAttempt = await request(app)
      .post(`/api/documents/${aliceDocId}/shares`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ recipientEmail: 'admin@alpha.io', permission: 'view_only' });
    expect(bobShareAttempt.status).toBe(403);

    const bobDeleteAttempt = await request(app)
      .delete(`/api/documents/${aliceDocId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobDeleteAttempt.status).toBe(403);
  });

  it('19. Cookie CSRF protection blocks cookie-auth POST without X-CSRF-Token header', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob@alpha.io', password: 'ValidShield!2026' });
    const cookies = loginRes.headers['set-cookie'];
    const csrfToken = loginRes.body.csrfToken;

    const noCsrfRes = await request(app)
      .post('/api/documents/requests')
      .set('Cookie', cookies)
      .send({ requestedTitle: 'Q1 Report', reason: 'Audit check' });
    expect(noCsrfRes.status).toBe(403);

    const withCsrfRes = await request(app)
      .post('/api/documents/requests')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({ requestedTitle: 'Q1 Report', reason: 'Audit check' });
    expect(withCsrfRes.status).toBe(201);
  });

  it('20. Approvals workflow & Ed25519 document signing & encrypted backup verification', async () => {
    // Share requiring approval
    const pendingShare = await request(app)
      .post(`/api/documents/${aliceDocId}/shares`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        recipientEmail: 'bob@alpha.io',
        permission: 'view_and_download',
        requiresApproval: true,
        notes: 'Needs admin sign-off',
      });
    expect(pendingShare.status).toBe(201);
    expect(pendingShare.body.share.status).toBe('pending_approval');

    // Bob still blocked before approval
    const blockedBeforeApprove = await request(app)
      .get(`/api/documents/${aliceDocId}/view`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(blockedBeforeApprove.status).toBe(403);

    // Admin approves
    const approvalId = pendingShare.body.share.approvalId;
    const approveRes = await request(app)
      .post(`/api/approvals/${approvalId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Verified need-to-know' });
    expect(approveRes.status).toBe(200);

    // Bob now has download access
    const allowedAfterApprove = await request(app)
      .get(`/api/documents/${aliceDocId}/download`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(allowedAfterApprove.status).toBe(200);

    // Ed25519 signing & verification
    const signReqRes = await request(app)
      .post('/api/signing/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ documentId: aliceDocId, signerEmail: 'alice@alpha.io' });
    expect(signReqRes.status).toBe(201);

    const signExec = await request(app)
      .post(`/api/signing/requests/${signReqRes.body.signingRequest._id}/sign`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(signExec.status).toBe(200);
    expect(signExec.body.signingRequest.status).toBe('signed');

    const verifySig = await request(app)
      .get(`/api/signing/requests/${signReqRes.body.signingRequest._id}/verify`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(verifySig.status).toBe(200);
    expect(verifySig.body.verified).toBe(true);

    // Encrypted backup creation and verification (Super Admin)
    const bkpCreate = await request(app)
      .post('/api/backups')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ type: 'manual' });
    expect(bkpCreate.status).toBe(201);

    const bkpVerify = await request(app)
      .post(`/api/backups/${bkpCreate.body.backup._id}/verify`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(bkpVerify.status).toBe(200);
    expect(bkpVerify.body.valid).toBe(true);
  });
});
