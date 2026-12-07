import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Clock, Share2, ShieldCheck, KeyRound, Lock } from 'lucide-react';
import api from '../../services/api';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';

export function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/overview')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading Admin Portal..." />;

  const stats = data?.stats || {};
  const sec = data?.securityStatus || {};
  const activity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-400/20 bg-navy-950/75 backdrop-blur-md px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
            Scoped Organization Administration
          </div>
          <h1 className="text-2xl font-bold text-white mt-0.5">Administrator Security Console</h1>
          <p className="text-sm text-slate-300 mt-1">
            Manage assigned users, permitted documents, access approvals, and scoped audit events.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/approvals">
            <Button variant="primary">Review Approvals ({stats.pendingApprovals ?? 0})</Button>
          </Link>
          <Link to="/documents">
            <Button variant="outline">Documents</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-sky-400/20 border border-sky-400/20 rounded-xl overflow-hidden shadow-card">
        {[
          { label: 'Scoped Users', value: stats.scopedUsers ?? 0, icon: Users },
          { label: 'Accessible Docs', value: stats.accessibleDocuments ?? 0, icon: FileText },
          { label: 'Pending Approvals', value: stats.pendingApprovals ?? 0, icon: Clock },
          { label: 'Shared With You', value: stats.activeSharesReceived ?? 0, icon: Share2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="bg-navy-950/85 backdrop-blur-md p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  {item.label}
                </span>
                <Icon className="w-4 h-4 text-cyan-300" />
              </div>
              <div className="text-2xl font-display font-bold text-white mt-2 tabular-nums">
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Recent Authorized Activity"
            subtitle="Scoped to your organization boundary (excluding Super Admin internal actions)"
            action={
              <Link to="/audit-logs">
                <Button variant="outline" size="sm">Scoped Logs</Button>
              </Link>
            }
          />
          <div className="divide-y divide-surface-border">
            {activity.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">No recent authorized activity.</div>
            ) : (
              activity.map((evt) => (
                <div key={evt.eventId} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">{evt.action}</span>
                      <Badge tone={statusTone(evt.outcome)}>{evt.outcome}</Badge>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {evt.actorEmail} {evt.targetLabel ? `• ${evt.targetLabel}` : ''}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {new Date(evt.timestamp).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 h-fit">
          <CardHeader title="Administrator Session & Posture" />
          <div className="divide-y divide-surface-border text-sm">
            <div className="px-5 py-3.5 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-slate-400">Admin Role</div>
                <div className="font-semibold text-white mt-0.5">{sec.adminRole}</div>
              </div>
            </div>
            <div className="px-5 py-3.5 flex items-start gap-3">
              <KeyRound className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-slate-400">MFA Status</div>
                <div className="font-semibold text-white mt-0.5">{sec.mfaStatus}</div>
              </div>
            </div>
            <div className="px-5 py-3.5 flex items-start gap-3">
              <Lock className="w-4 h-4 text-cyan-300 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-slate-400">Session & Security Status</div>
                <div className="font-semibold text-white mt-0.5">{sec.sessionStatus}</div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
