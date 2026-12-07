const { v4: uuidv4 } = require('uuid');
const AuditLog = require('../models/AuditLog');
const { sha256, hmacSha256 } = require('../utils/crypto');

const GENESIS_HASH = '0'.repeat(64);

// Simple async mutex to keep sequence + previousHash strictly ordered under concurrent writes
let writeChain = Promise.resolve();

function canonicalPayload(entry) {
  return JSON.stringify({
    sequence: entry.sequence,
    eventId: entry.eventId,
    category: entry.category,
    organizationId: entry.organizationId ? String(entry.organizationId) : null,
    actorId: entry.actorId ? String(entry.actorId) : null,
    actorEmail: entry.actorEmail,
    actorRole: entry.actorRole,
    targetType: entry.targetType,
    targetId: entry.targetId,
    targetLabel: entry.targetLabel,
    action: entry.action,
    outcome: entry.outcome,
    ipAddress: entry.ipAddress,
    metadata: entry.metadata || {},
    timestamp: new Date(entry.timestamp).toISOString(),
  });
}

function computeEntryHash(previousHash, entry) {
  return sha256(`${previousHash}|${canonicalPayload(entry)}`);
}

async function recordAuditEvent({
  category = 'security',
  organizationId = null,
  actorId = null,
  actorEmail = 'system',
  actorRole = 'SYSTEM',
  targetType = 'system',
  targetId = '',
  targetLabel = '',
  action,
  outcome = 'SUCCESS',
  ipAddress = '127.0.0.1',
  userAgent = '',
  metadata = {},
}) {
  const run = async () => {
    const latest = await AuditLog.findOne().sort({ sequence: -1 }).lean();
    const sequence = latest ? latest.sequence + 1 : 1;
    const previousHash = latest ? latest.currentHash : GENESIS_HASH;
    const timestamp = new Date();
    const eventId = `EVT-${sequence.toString().padStart(6, '0')}-${uuidv4().slice(0, 8).toUpperCase()}`;

    const entryData = {
      sequence,
      eventId,
      category,
      organizationId: organizationId || null,
      actorId: actorId || null,
      actorEmail,
      actorRole,
      targetType,
      targetId: String(targetId || ''),
      targetLabel: String(targetLabel || ''),
      action,
      outcome,
      ipAddress,
      userAgent,
      metadata,
      timestamp,
    };

    const currentHash = computeEntryHash(previousHash, entryData);
    const hmacSignature = hmacSha256(currentHash);

    const doc = await AuditLog.create({
      ...entryData,
      previousHash,
      currentHash,
      hmacSignature,
    });

    return doc;
  };

  // Serialize writes through promise chain so concurrent requests never fork sequence numbers
  const resultPromise = writeChain.then(run, run);
  writeChain = resultPromise.catch(() => {});
  return resultPromise;
}

async function verifyAuditChain(organizationId = null) {
  const query = organizationId ? { organizationId } : {};
  // Note: full chain verification must always check the global sequence if no org filter;
  // when org filter is requested, we still verify global chain first because sequence is global.
  const allLogs = await AuditLog.find({}).sort({ sequence: 1 }).lean();

  let expectedPrevHash = GENESIS_HASH;
  let expectedSequence = 1;
  const anomalies = [];

  for (const log of allLogs) {
    if (log.sequence !== expectedSequence) {
      anomalies.push({
        eventId: log.eventId,
        sequence: log.sequence,
        reason: `Sequence gap or out-of-order entry: expected ${expectedSequence}, got ${log.sequence}`,
      });
    }

    if (log.previousHash !== expectedPrevHash) {
      anomalies.push({
        eventId: log.eventId,
        sequence: log.sequence,
        reason: 'Previous hash mismatch (chain link broken)',
      });
    }

    const recomputedHash = computeEntryHash(log.previousHash, log);
    if (recomputedHash !== log.currentHash) {
      anomalies.push({
        eventId: log.eventId,
        sequence: log.sequence,
        reason: 'Content hash mismatch (record payload modified)',
      });
    }

    const recomputedHmac = hmacSha256(log.currentHash);
    if (recomputedHmac !== log.hmacSignature) {
      anomalies.push({
        eventId: log.eventId,
        sequence: log.sequence,
        reason: 'HMAC signature mismatch (integrity key mismatch or tampering)',
      });
    }

    expectedPrevHash = log.currentHash;
    expectedSequence = log.sequence + 1;
  }

  const scopedCount = organizationId
    ? allLogs.filter((l) => String(l.organizationId || '') === String(organizationId)).length
    : allLogs.length;

  return {
    valid: anomalies.length === 0,
    totalEventsChecked: allLogs.length,
    scopedEvents: scopedCount,
    latestSequence: allLogs.length ? allLogs[allLogs.length - 1].sequence : 0,
    latestHash: allLogs.length ? allLogs[allLogs.length - 1].currentHash : GENESIS_HASH,
    anomalies,
    verifiedAt: new Date().toISOString(),
    limitationNote:
      'Hash chaining + HMAC detects in-place tampering of individual records. If an attacker gains full database write access AND the server HMAC secret, they could recompute the entire chain; pair with external WORM checkpoints or protected off-host backups for full immutability.',
  };
}

module.exports = {
  GENESIS_HASH,
  recordAuditEvent,
  verifyAuditChain,
  computeEntryHash,
};
