import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FolderInput, Share2, Activity, ShieldCheck, Upload } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';

export function UserDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/overview')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading your Zero-Trust workspace..." />;

  const stats = data?.stats || {};
  const sec = data?.securityStatus || {};
  const activity = data?.recentActivity || [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-400/20 bg-navy-950/75 backdrop-blur-md px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
            ValidShield Workspace
          </div>
          <h1 className="text-2xl font-bold text-white mt-0.5">Welcome, {user?.name}</h1>
          <p className="text-sm text-slate-300 mt-1">
            Your documents are private by default with instant access revocation controls.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/documents">
            <Button variant="primary">
              <Upload className="w-4 h-4" />
              Manage & Upload Documents
            </Button>
          </Link>
          <Link to="/settings">
            <Button variant="outline">Security & MFA</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-sky-400/20 border border-sky-400/20 rounded-xl overflow-hidden shadow-card">
        {[
          { label: 'Owned Documents', value: stats.ownedDocuments ?? 0, icon: FileText },
          { label: 'Shared With Me', value: stats.sharedWithMe ?? 0, icon: FolderInput },
          { label: 'Shared By Me', value: stats.sharedByMe ?? 0, icon: Share2 },
          { label: 'Active Sessions', value: stats.activeSessions ?? 0, icon: Activity },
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
            title="My Recent Activity"
            action={
              <Link to="/my-activity">
                <Button variant="outline" size="sm">Full Activity</Button>
              </Link>
            }
          />
          <div className="divide-y divide-surface-border">
            {activity.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">No personal activity recorded yet.</div>
            ) : (
              activity.map((evt) => (
                <div key={evt.eventId} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">{evt.action}</span>
                      <Badge tone={statusTone(evt.outcome)}>{evt.outcome}</Badge>
                    </div>
                    {evt.targetLabel && <div className="text-xs text-slate-300 mt-0.5">{evt.targetLabel}</div>}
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
          <CardHeader title="Account Security Summary" />
          <div className="divide-y divide-surface-border text-sm">
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">MFA Protection</span>
              <span className="font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {sec.mfaStatus}
              </span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">Session State</span>
              <span className="font-semibold text-white">{sec.sessionStatus}</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">Last Login</span>
              <span className="font-mono text-xs text-slate-200 tabular-nums">
                {sec.lastLogin ? new Date(sec.lastLogin).toLocaleString() : 'Active'}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
