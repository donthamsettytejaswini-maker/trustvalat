import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Download, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';

const ACTION_OPTIONS = [
  '',
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGIN_LOCKED_OUT',
  'MFA_ENABLED',
  'MFA_VERIFIED',
  'SESSION_OPENED',
  'SESSION_CLOSED',
  'SESSION_REVOKED',
  'USER_CREATED',
  'DOCUMENT_UPLOADED',
  'DOCUMENT_VIEWED',
  'DOCUMENT_DOWNLOADED',
  'DOCUMENT_SHARED',
  'PERMISSION_CHANGED',
  'PERMISSION_REVOKED',
  'SECURITY_POLICY_UPDATED',
  'DOCUMENT_SIGNED',
  'BACKUP_CREATED',
  'AUDIT_CHAIN_VERIFIED',
];

export function AuditLogsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [tab, setTab] = useState('security');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [actorEmail, setActorEmail] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [chainResult, setChainResult] = useState(null);

  const canVerifyOrExport = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/audit-logs', {
        params: { tab, search, action, actorEmail, fromDate, toDate, limit: 100 },
      });
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load audit logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, action, actorEmail, fromDate, toDate, addToast]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleVerifyIntegrity = async () => {
    setVerifying(true);
    try {
      const { data } = await api.get('/audit-logs/verify');
      setChainResult(data);
      addToast(
        data.valid
          ? `Chain integrity verified across ${data.totalEventsChecked} events`
          : 'Audit chain integrity anomaly detected!',
        data.valid ? 'success' : 'error'
      );
      fetchLogs();
    } catch (err) {
      addToast(err.response?.data?.error || 'Chain verification failed', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleExport = async (format) => {
    try {
      const response = await api.get('/audit-logs/export', {
        params: { format },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `validshield-audit-logs.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast(`Exported audit logs (${format.toUpperCase()})`, 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Export failed', 'error');
    }
  };

  const shortHash = (h) => (h ? `${h.slice(0, 10)}...${h.slice(-6)}` : '—');

  const columns = [
    {
      key: 'eventId',
      header: 'Event ID',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.eventId}</span>,
    },
    {
      key: 'actorEmail',
      header: 'Actor',
      render: (r) => (
        <div>
          <div className="text-xs font-medium text-navy-900">{r.actorEmail}</div>
          <div className="text-[11px] text-slate-400">{r.actorRole}</div>
        </div>
      ),
    },
    {
      key: 'targetLabel',
      header: 'Target',
      render: (r) => <span className="text-xs text-slate-700">{r.targetLabel || r.targetType || '—'}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => <span className="font-mono text-xs font-semibold text-teal-800">{r.action}</span>,
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) => <Badge tone={statusTone(r.outcome)}>{r.outcome}</Badge>,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (r) => <span className="text-xs text-slate-500">{new Date(r.timestamp).toLocaleString()}</span>,
    },
    {
      key: 'ipAddress',
      header: 'IP Address',
      render: (r) => <span className="font-mono text-xs text-slate-500">{r.ipAddress}</span>,
    },
    {
      key: 'previousHash',
      header: 'Previous Hash',
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-500" title={r.previousHash}>
          {shortHash(r.previousHash)}
        </span>
      ),
    },
    {
      key: 'currentHash',
      header: 'Current Hash',
      render: (r) => (
        <span className="font-mono text-[11px] text-navy-900" title={r.currentHash}>
          {shortHash(r.currentHash)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Audit Logs</h1>
          <p className="text-sm text-slate-500 mt-0.5">Complete record of system and security activity.</p>
        </div>

        {canVerifyOrExport && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="teal" onClick={handleVerifyIntegrity} loading={verifying}>
              <ShieldCheck className="w-4 h-4" />
              Verify Chain Integrity
            </Button>
            <Button variant="outline" onClick={() => handleExport('csv')}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={() => handleExport('json')}>
              <Download className="w-4 h-4" />
              Export JSON
            </Button>
          </div>
        )}
      </div>

      {chainResult && (
        <Alert
          type={chainResult.valid ? 'success' : 'error'}
          title={
            chainResult.valid
              ? `Cryptographic Hash Chain Verified (${chainResult.totalEventsChecked} events)`
              : `Hash Chain Anomaly Detected (${chainResult.anomalies.length} issue(s))`
          }
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {chainResult.valid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>
                Latest Sequence: <strong>#{chainResult.latestSequence}</strong> • Head Hash:{' '}
                <code className="font-mono">{shortHash(chainResult.latestHash)}</code>
              </span>
            </div>
            <p className="opacity-85">{chainResult.limitationNote}</p>
          </div>
        </Alert>
      )}

      <Card>
        <div className="px-4 pt-3 border-b border-surface-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <button
              onClick={() => setTab('security')}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === 'security'
                ? 'border-shield-orange text-navy-900'
                : 'border-transparent text-slate-500 hover:text-navy-900'
                }`}
            >
              Security Events (Tamper-Evident)
            </button>
            <button
              onClick={() => setTab('activity')}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === 'activity'
                ? 'border-shield-orange text-navy-900'
                : 'border-transparent text-slate-500 hover:text-navy-900'
                }`}
            >
              Activity Logs (User / Admin / Agent / Frontend)
            </button>
          </div>
          <span className="text-xs text-slate-400 pr-2">{total} total record(s)</span>
        </div>

        <div className="p-4 border-b border-surface-border bg-surface-page/50 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search action or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30"
            />
          </div>

          <Select value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All Actions</option>
            {ACTION_OPTIONS.filter(Boolean).map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </Select>

          <Input
            placeholder="Filter actor email..."
            value={actorEmail}
            onChange={(e) => setActorEmail(e.target.value)}
          />
          <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading audit trail...</div>
        ) : (
          <DataTable columns={columns} rows={logs} keyField="eventId" />
        )}
      </Card>
    </div>
  );
}
