import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  FileText,
  Share2,
  Activity,
  ShieldAlert,
  Clock,
  AlertOctagon,
  ShieldCheck,
  Database,
  HardDrive,
  KeyRound,
  Lock,
} from 'lucide-react';
import api from '../../services/api';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';

export function SuperAdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/overview')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading Super Admin security posture..." />;

  const stats = data?.stats || {};
  const sec = data?.securityStatus || {};
  const activity = data?.recentActivity || [];

  const statCards = [
    { label: 'Total Users', value: stats.totalUsers ?? 0, icon: Users, accent: 'text-cyan-300' },
    { label: 'Active Users', value: stats.activeUsers ?? 0, icon: UserCheck, accent: 'text-emerald-300' },
    { label: 'Total Documents', value: stats.totalDocuments ?? 0, icon: FileText, accent: 'text-sky-300' },
    { label: 'Shared Documents', value: stats.sharedDocuments ?? 0, icon: Share2, accent: 'text-teal-300' },
    { label: 'Active Sessions', value: stats.activeSessions ?? 0, icon: Activity, accent: 'text-indigo-300' },
    { label: 'Security Events', value: stats.securityEvents ?? 0, icon: ShieldAlert, accent: 'text-cyan-300' },
    { label: 'Pending Approvals', value: stats.pendingApprovals ?? 0, icon: Clock, accent: 'text-amber-300' },
    { label: 'Failed Logins', value: stats.failedAuthAttempts ?? 0, icon: AlertOctagon, accent: 'text-rose-300' },
  ];

  const securityRows = [
    { label: 'MFA Status', value: sec.mfaStatus, icon: KeyRound, ok: sec.mfaStatus === 'Enabled' },
    { label: 'Password Strength', value: sec.passwordStrength, icon: Lock, ok: true },
    { label: 'Session Security', value: sec.sessionSecurity, icon: ShieldCheck, ok: true },
    {
      label: 'Last Login',
      value: sec.lastLogin ? new Date(sec.lastLogin).toLocaleString() : 'Current Session',
      icon: Clock,
      ok: true,
    },
    {
      label: 'Database',
      value: sec.databaseConnection,
      icon: Database,
      ok: String(sec.databaseConnection).includes('Connected'),
    },
    { label: 'Storage', value: sec.storageSecurity, icon: HardDrive, ok: true },
  ];

  return (
    <div className="space-y-6">
      {/* Command Header Strip */}
      <div className="rounded-xl border border-sky-400/20 bg-navy-950/75 backdrop-blur-md px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
            Super Admin Command Center
          </div>
          <h1 className="text-2xl font-bold text-white mt-0.5">Welcome back, Super Admin</h1>
          <p className="text-sm text-slate-300 mt-1">
            Zero-trust oversight across accounts, policies, tamper-evident audit chains, and backups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/users">
            <Button variant="primary">Manage Users</Button>
          </Link>
          <Link to="/audit-logs">
            <Button variant="outline">Verify Audit Chain</Button>
          </Link>
        </div>
      </div>

      {/* Hairline-Divided Telemetry Matrix */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-sky-400/20 border border-sky-400/20 rounded-xl overflow-hidden shadow-card">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="bg-navy-950/85 backdrop-blur-md p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  {item.label}
                </span>
                <Icon className={`w-4 h-4 ${item.accent}`} />
              </div>
              <div className="text-2xl font-display font-bold text-white mt-2 tabular-nums">
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* 2-Column Operations Split */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Recent Security & System Activity"
            subtitle="Live hash-chained events recorded by the backend"
            action={
              <Link to="/audit-logs">
                <Button variant="outline" size="sm">Full Audit Logs</Button>
              </Link>
            }
          />
          <div className="divide-y divide-surface-border">
            {activity.length === 0 ? (
              <div className="p-6 text-sm text-slate-400 text-center">No recent events recorded.</div>
            ) : (
              activity.map((evt) => (
                <div key={evt.eventId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold text-white">{evt.action}</span>
                      <Badge tone={statusTone(evt.outcome)}>{evt.outcome}</Badge>
                      <span className="text-[11px] text-slate-400 font-mono">{evt.eventId}</span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 truncate">
                      {evt.actorEmail}
                      {evt.targetLabel ? ` • ${evt.targetLabel}` : ''}
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(evt.timestamp).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 h-fit">
          <CardHeader
            title="System Security Posture"
            subtitle="Live policy & infrastructure telemetry"
            action={
              <Link to="/settings">
                <Button variant="outline" size="sm">Configure</Button>
              </Link>
            }
          />
          <div className="divide-y divide-surface-border">
            {securityRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-300">{row.label}</div>
                      <div className="text-xs text-white mt-0.5 break-words">{row.value}</div>
                    </div>
                  </div>
                  <Badge tone={row.ok ? 'emerald' : 'amber'}>{row.ok ? 'Healthy' : 'Review'}</Badge>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
