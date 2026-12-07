const AuditLog = require('../models/AuditLog');
const { verifyAuditChain, recordAuditEvent } = require('../services/auditService');
const { getOrCreatePolicy } = require('../services/policyService');

async function listAuditLogs(req, res, next) {
  try {
    const {
      tab = 'security',
      search = '',
      action = '',
      actorEmail = '',
      fromDate = '',
      toDate = '',
      limit = 50,
      page = 1,
    } = req.query;

    const filter = {};
    if (req.user.role === 'USER') {
      filter.actorId = req.user._id;
      filter.organizationId = req.user.organizationId;
    } else if (req.user.role === 'ADMIN') {
      const policy = await getOrCreatePolicy(req.user.organizationId);
      if (!policy.adminCapabilities?.adminsCanViewScopedAuditLogs) {
        return res.status(403).json({ error: 'Scoped audit viewing is disabled for Admins by policy' });
      }
      filter.organizationId = req.user.organizationId;
      filter.actorRole = { $ne: 'SUPER_ADMIN' };
    } else {
      // SUPER_ADMIN sees full organization events + unattributed auth failures
      filter.$or = [
        { organizationId: req.user.organizationId },
        { organizationId: null },
      ];
    }

    if (tab === 'security') {
      // Security tab displays tamper-evident security & admin events
      filter.category = { $in: ['security', 'admin_activity'] };
    } else if (tab === 'activity') {
      // Activity tab covers all categories or user/admin/agent/frontend activity
    }

    if (action) filter.action = action;
    if (actorEmail) {
      filter.actorEmail = new RegExp(actorEmail.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (fromDate || toDate) {
      filter.timestamp = {};
      if (fromDate) filter.timestamp.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        filter.timestamp.$lte = end;
      }
    }
    if (search) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { action: rx },
            { actorEmail: rx },
            { targetLabel: rx },
            { eventId: rx },
          ],
        },
      ];
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ sequence: -1 })
        .skip((parsedPage - 1) * parsedLimit)
        .limit(parsedLimit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      logs,
      total,
      page: parsedPage,
      limit: parsedLimit,
    });
  } catch (err) {
    next(err);
  }
}

async function verifyChain(req, res, next) {
  try {
    const result = await verifyAuditChain(req.user.organizationId);
    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'audit_chain',
      action: 'AUDIT_CHAIN_VERIFIED',
      outcome: result.valid ? 'SUCCESS' : 'FAILURE',
      ipAddress: req.clientIp,
      metadata: {
        valid: result.valid,
        checked: result.totalEventsChecked,
        anomalies: result.anomalies.length,
      },
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function exportAuditLogs(req, res, next) {
  try {
    const format = String(req.query.format || 'json').toLowerCase();
    const filter =
      req.user.role === 'SUPER_ADMIN'
        ? { $or: [{ organizationId: req.user.organizationId }, { organizationId: null }] }
        : { organizationId: req.user.organizationId, actorRole: { $ne: 'SUPER_ADMIN' } };

    const logs = await AuditLog.find(filter).sort({ sequence: -1 }).limit(1000).lean();

    await recordAuditEvent({
      category: 'security',
      organizationId: req.user.organizationId,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      targetType: 'audit_logs',
      action: 'AUDIT_LOGS_EXPORTED',
      outcome: 'SUCCESS',
      ipAddress: req.clientIp,
      metadata: { format, count: logs.length },
    });

    if (format === 'csv') {
      const headers = [
        'sequence',
        'eventId',
        'timestamp',
        'actorEmail',
        'actorRole',
        'action',
        'targetLabel',
        'outcome',
        'ipAddress',
        'previousHash',
        'currentHash',
      ];
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const rows = [
        headers.join(','),
        ...logs.map((l) => headers.map((h) => escapeCsv(l[h])).join(',')),
      ];
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="validshield-audit-logs.csv"');
      return res.send(rows.join('\n'));
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="validshield-audit-logs.json"');
    res.json({ exportedAt: new Date().toISOString(), count: logs.length, logs });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAuditLogs,
  verifyChain,
  exportAuditLogs,
};
