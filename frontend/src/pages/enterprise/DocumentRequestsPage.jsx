import React, { useEffect, useState } from 'react';
import { Inbox, Plus } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/FormControls';

export function DocumentRequestsPage() {
  const { addToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    requestedTitle: '',
    targetOwnerEmail: '',
    requestedPermission: 'view_only',
    reason: '',
  });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/documents/requests/list');
      setRequests(data.requests || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load document requests', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/documents/requests', form);
      addToast('Document request submitted', 'success');
      setOpen(false);
      setForm({
        requestedTitle: '',
        targetOwnerEmail: '',
        requestedPermission: 'view_only',
        reason: '',
      });
      load();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to submit request', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Document Requests</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track requested confidential documents and access permissions
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          New Request
        </Button>
      </div>

      <Card>
        <CardHeader title="My Document Requests" />
        <div className="divide-y divide-surface-border">
          {requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No document requests found.</div>
          ) : (
            requests.map((r) => (
              <div key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-semibold text-navy-900 flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-shield-teal" />
                    {r.requestedTitle}
                    <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Permission: {r.requestedPermission} • Reason: {r.reason}
                  </div>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Request Document">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Document Title"
            required
            value={form.requestedTitle}
            onChange={(e) => setForm({ ...form, requestedTitle: e.target.value })}
          />
          <Input
            label="Owner Email (Optional)"
            type="email"
            value={form.targetOwnerEmail}
            onChange={(e) => setForm({ ...form, targetOwnerEmail: e.target.value })}
          />
          <Select
            label="Requested Permission"
            value={form.requestedPermission}
            onChange={(e) => setForm({ ...form, requestedPermission: e.target.value })}
          >
            <option value="view_only">View Only</option>
            <option value="view_and_download">View and Download</option>
          </Select>
          <Textarea
            label="Justification"
            required
            rows={3}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Submit
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
