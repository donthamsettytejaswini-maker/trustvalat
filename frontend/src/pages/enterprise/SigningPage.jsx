import React, { useEffect, useState } from 'react';
import { FileSignature, ShieldCheck, Plus } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';

export function SigningPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [requests, setRequests] = useState([]);
  const [docs, setDocs] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [verifyInfo, setVerifyInfo] = useState(null);
  const [form, setForm] = useState({ documentId: '', signerEmail: '', notes: '' });
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const [srRes, docsRes, dirRes] = await Promise.all([
        api.get('/signing/requests'),
        api.get('/documents', { params: { tab: 'mine' } }),
        api.get('/users/directory'),
      ]);
      setRequests(srRes.data.signingRequests || []);
      const ownDocs = docsRes.data.documents || [];
      setDocs(ownDocs);
      setRecipients(dirRes.data.recipients || []);
      setForm((f) => ({ ...f, documentId: ownDocs[0]?.id || '' }));
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load signing requests', 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/signing/requests', form);
      addToast('Cryptographic signing request created', 'success');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to create signing request', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSign = async (id) => {
    setLoading(true);
    try {
      await api.post(`/signing/requests/${id}/sign`);
      addToast('Document cryptographically signed with Ed25519 certificate', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Signing failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (id) => {
    try {
      const { data } = await api.get(`/signing/requests/${id}/verify`);
      setVerifyInfo({ id, ...data });
    } catch (err) {
      addToast(err.response?.data?.error || 'Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Cryptographic Document Signing</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ed25519 digital signatures bound to document SHA-256 checksums and user certificates
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          Request Signature
        </Button>
      </div>

      {verifyInfo && (
        <Alert
          type={verifyInfo.verified ? 'success' : 'error'}
          title={
            verifyInfo.verified
              ? 'Cryptographic Signature Verified'
              : 'Signature Verification Failed'
          }
        >
          Algorithm: {verifyInfo.algorithm} • Certificate Serial:{' '}
          <code className="font-mono">{verifyInfo.certificateSerial}</code> • Document Hash Unchanged:{' '}
          <strong>{String(verifyInfo.hashMatchesCurrentDoc)}</strong>
        </Alert>
      )}

      <Card>
        <CardHeader title="Signing Requests & History" />
        <div className="divide-y divide-surface-border">
          {requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No signing requests yet. Create one for any owned document.
            </div>
          ) : (
            requests.map((sr) => {
              const isDesignatedSigner = String(sr.signerId?._id) === String(user?.id);
              return (
                <div key={sr._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                  <div>
                    <div className="font-semibold text-navy-900 flex items-center gap-2">
                      <FileSignature className="w-4 h-4 text-shield-teal" />
                      {sr.documentId?.title || 'Document'}
                      <Badge tone={statusTone(sr.status)}>{sr.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Signer: <span className="font-medium">{sr.signerId?.email}</span> • Requested by:{' '}
                      {sr.requestedBy?.email}
                    </div>
                    {sr.certificateId && (
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        Cert: {sr.certificateId.serialNumber} • Request ID: {sr._id}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {sr.status === 'pending' && isDesignatedSigner && (
                      <Button size="sm" variant="teal" onClick={() => handleSign(sr._id)} loading={loading}>
                        Sign with Ed25519
                      </Button>
                    )}
                    {sr.status === 'signed' && (
                      <Button size="sm" variant="outline" onClick={() => handleVerify(sr._id)}>
                        <ShieldCheck className="w-3.5 h-3.5 text-shield-emerald" />
                        Verify Signature
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Signature Request">
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <Select
            label="Owned Document"
            required
            value={form.documentId}
            onChange={(e) => setForm({ ...form, documentId: e.target.value })}
          >
            <option value="">Select document...</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.classification})
              </option>
            ))}
          </Select>

          <Select
            label="Designated Signer (defaults to you if empty)"
            value={form.signerEmail}
            onChange={(e) => setForm({ ...form, signerEmail: e.target.value })}
          >
            <option value="">Myself ({user?.email})</option>
            {recipients.map((r) => (
              <option key={r.id} value={r.email}>
                {r.name} ({r.email})
              </option>
            ))}
          </Select>

          <Input
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Send Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
