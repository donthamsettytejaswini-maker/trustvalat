import React, { useEffect, useState } from 'react';
import { DatabaseBackup, ShieldCheck, RotateCcw, Plus } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { ConfirmDialog } from '../../components/ui/Modal';

export function BackupsPage() {
  const { addToast } = useToast();

  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/backups');
      setBackups(data.backups || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load backups', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      await api.post('/backups', { type: 'manual' });
      addToast('Encrypted backup snapshot created in private storage', 'success');
      loadBackups();
    } catch (err) {
      addToast(err.response?.data?.error || 'Backup creation failed', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleVerifyBackup = async (id) => {
    try {
      const { data } = await api.post(`/backups/${id}/verify`);
      addToast(
        data.valid ? 'Backup SHA-256 checksum & AES-256-GCM decryption verified' : 'Backup integrity failed!',
        data.valid ? 'success' : 'error'
      );
      loadBackups();
    } catch (err) {
      addToast(err.response?.data?.error || 'Backup verification failed', 'error');
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    setCreating(true);
    try {
      const { data } = await api.post(`/backups/${restoreTarget._id}/restore`);
      addToast(data.message, 'success');
      setRestoreTarget(null);
      loadBackups();
    } catch (err) {
      addToast(err.response?.data?.error || 'Restore failed', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Encrypted Backups</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            AES-256-GCM encrypted private snapshots, integrity verification, and restore checkpoints
          </p>
        </div>
        <Button variant="primary" onClick={handleCreateBackup} loading={creating}>
          <Plus className="w-4 h-4" />
          Create Encrypted Backup
        </Button>
      </div>

      <Alert type="info" title="Private Encrypted Backup Storage">
        Snapshots are encrypted with AES-256-GCM using the server backup key and stored inside the
        non-web-accessible private storage directory with SHA-256 integrity checksums.
      </Alert>

      <Card>
        <CardHeader title="Backup History & Retention" />
        <div className="divide-y divide-surface-border">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading backups...</div>
          ) : backups.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No backups created yet.</div>
          ) : (
            backups.map((b) => (
              <div key={b._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-semibold text-navy-900 flex items-center gap-2">
                    <DatabaseBackup className="w-4 h-4 text-shield-teal" />
                    <span className="font-mono">{b.backupId}</span>
                    <Badge tone={statusTone(b.status)}>{b.status}</Badge>
                    <Badge tone="teal">AES-256-GCM</Badge>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Users: {b.recordCounts?.users} • Docs: {b.recordCounts?.documents} • Shares:{' '}
                    {b.recordCounts?.shares} • Audit Events: {b.recordCounts?.auditLogs} • Retention:{' '}
                    {b.retentionDays}d
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    SHA-256: {b.checksumSha256?.slice(0, 24)}...
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleVerifyBackup(b._id)}>
                    <ShieldCheck className="w-3.5 h-3.5 text-shield-emerald" />
                    Verify
                  </Button>
                  <Button size="sm" variant="navy" onClick={() => setRestoreTarget(b)}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={handleRestore}
        loading={creating}
        variant="primary"
        title="Execute Backup Restore Checkpoint"
        message={`Validate and apply restore checkpoint from encrypted archive ${restoreTarget?.backupId}? This action will be permanently recorded in the audit trail.`}
        confirmLabel="Confirm Restore"
      />
    </div>
  );
}
