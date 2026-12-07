import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import api from '../../services/api';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';

export function MyActivityPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/audit-logs', { params: { tab: 'activity', limit: 100 } })
      .then((res) => setLogs(res.data.logs || []))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    {
      key: 'eventId',
      header: 'Event ID',
      render: (r) => <span className="font-mono text-xs">{r.eventId}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => <span className="font-mono text-xs font-semibold text-teal-800">{r.action}</span>,
    },
    {
      key: 'targetLabel',
      header: 'Target',
      render: (r) => <span className="text-xs">{r.targetLabel || r.targetType}</span>,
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
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
          <Activity className="w-6 h-6 text-shield-teal" />
          My Activity Log
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Personal authentication, document access, and sharing audit history
        </p>
      </div>

      <Card>
        <CardHeader title="Personal Security Events" />
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading activity...</div>
        ) : (
          <DataTable columns={columns} rows={logs} keyField="eventId" />
        )}
      </Card>
    </div>
  );
}
