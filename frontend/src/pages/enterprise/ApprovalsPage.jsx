import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Clock } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';

export function ApprovalsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadApprovals = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/approvals');
      setApprovals(data.approvals || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load approvals', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const decide = async (id, action) => {
    try {
      await api.post(`/approvals/${id}/${action}`, {
        note: action === 'approve' ? 'Approved via ValidShield console' : 'Rejected by reviewer',
      });
      addToast(`Request ${action}d and logged in audit trail`, 'success');
      loadApprovals();
    } catch (err) {
      addToast(err.response?.data?.error || 'Decision failed', 'error');
    }
  };

  const canDecide = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Approvals Workflow</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Review pending document sharing, access, and privileged action requests
        </p>
      </div>

      <Card>
        <CardHeader title="Approval Queue & Decision History" />
        <div className="divide-y divide-surface-border">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading approvals...</div>
          ) : approvals.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No approval requests in queue.
            </div>
          ) : (
            approvals.map((a) => (
              <div key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span className="font-semibold text-navy-900 uppercase text-xs">{a.type}</span>
                    <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                    {a.documentId?.title && (
                      <span className="text-xs font-medium text-teal-800">
                        Document: {a.documentId.title}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    Requester: <strong>{a.requesterId?.email}</strong>
                    {a.targetUserId?.email ? ` → Target: ${a.targetUserId.email}` : ''} • Permission:{' '}
                    <code className="font-mono">{a.requestedPermission}</code>
                  </div>
                  {a.justification && (
                    <div className="text-xs text-slate-500 italic">&ldquo;{a.justification}&rdquo;</div>
                  )}
                </div>

                {a.status === 'pending' && canDecide ? (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="emerald" onClick={() => decide(a._id, 'approve')}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => decide(a._id, 'reject')}>
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </Button>
                  </div>
                ) : (
                  a.decidedBy && (
                    <div className="text-xs text-slate-400">
                      Decided by {a.decidedBy.email} on {new Date(a.decidedAt).toLocaleDateString()}
                    </div>
                  )
                )}
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
