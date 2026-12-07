import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Plus,
  Upload,
  Inbox,
  Eye,
  Share2,
  Download,
  Trash2,
  ShieldAlert,
  Search,
  Ban,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge, classificationTone, statusTone } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Input, Select, Textarea, Checkbox } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function DocumentsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') || 'mine';
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [classification, setClassification] = useState('');
  const [fileType, setFileType] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [newDocOpen, setNewDocOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Forms
  const [newDocForm, setNewDocForm] = useState({
    title: '',
    classification: 'Internal',
    status: 'Final',
    description: '',
    content: '',
    expiresAt: '',
  });
  const [uploadForm, setUploadForm] = useState({
    title: '',
    classification: 'Confidential',
    description: '',
    expiresAt: '',
    file: null,
  });
  const [reqForm, setReqForm] = useState({
    requestedTitle: '',
    reason: '',
    requestedPermission: 'view_only',
    targetOwnerEmail: '',
  });

  // Share state
  const [recipients, setRecipients] = useState([]);
  const [docShares, setDocShares] = useState([]);
  const [shareForm, setShareForm] = useState({
    recipientId: '',
    permission: 'view_only',
    expiresAt: '',
    requiresApproval: false,
    notes: '',
  });

  // Preview state
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && paramTab !== tab) {
      setTab(paramTab);
    }
  }, [searchParams, tab]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/documents', {
        params: {
          tab,
          search,
          sort,
          classification,
          fileType,
          status: statusFilter,
        },
      });
      setDocuments(data.documents || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load documents', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, sort, classification, fileType, statusFilter, addToast]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setSearchParams({ tab: nextTab });
  };

  const handleCreateNewDoc = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/documents', newDocForm);
      addToast('Private document created securely', 'success');
      setNewDocOpen(false);
      setNewDocForm({
        title: '',
        classification: 'Internal',
        status: 'Final',
        description: '',
        content: '',
        expiresAt: '',
      });
      fetchDocuments();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to create document', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!uploadForm.file) {
      return addToast('Please choose a file to upload', 'warning');
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadForm.file);
      fd.append('title', uploadForm.title || uploadForm.file.name);
      fd.append('classification', uploadForm.classification);
      fd.append('description', uploadForm.description);
      if (uploadForm.expiresAt) fd.append('expiresAt', uploadForm.expiresAt);

      await api.post('/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addToast('File uploaded to private storage', 'success');
      setUploadOpen(false);
      setUploadForm({
        title: '',
        classification: 'Confidential',
        description: '',
        expiresAt: '',
        file: null,
      });
      fetchDocuments();
    } catch (err) {
      addToast(err.response?.data?.error || 'Upload failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/documents/requests', reqForm);
      addToast('Document access request submitted', 'success');
      setRequestOpen(false);
      setReqForm({
        requestedTitle: '',
        reason: '',
        requestedPermission: 'view_only',
        targetOwnerEmail: '',
      });
    } catch (err) {
      addToast(err.response?.data?.error || 'Request failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openShareModal = async (doc) => {
    setShareDoc(doc);
    try {
      const [dirRes, sharesRes] = await Promise.all([
        api.get('/users/directory'),
        api.get(`/documents/${doc.id}/shares`),
      ]);
      const list = dirRes.data.recipients || [];
      setRecipients(list);
      setDocShares(sharesRes.data.shares || []);
      setShareForm({
        recipientId: list[0]?.id || '',
        permission: 'view_only',
        expiresAt: '',
        requiresApproval: false,
        notes: '',
      });
    } catch (err) {
      addToast(err.response?.data?.error || 'Could not load sharing records', 'error');
    }
  };

  const handleShareSubmit = async (e) => {
    e.preventDefault();
    if (!shareDoc || !shareForm.recipientId) return;
    setSubmitting(true);
    try {
      await api.post(`/documents/${shareDoc.id}/shares`, {
        recipientId: shareForm.recipientId,
        permission: shareForm.permission,
        expiresAt: shareForm.expiresAt || null,
        requiresApproval: shareForm.requiresApproval,
        notes: shareForm.notes,
      });
      addToast(
        shareForm.requiresApproval
          ? 'Share created and queued for admin approval'
          : 'Document shared securely',
        'success'
      );
      const { data } = await api.get(`/documents/${shareDoc.id}/shares`);
      setDocShares(data.shares || []);
      fetchDocuments();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to share document', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSharePermission = async (share) => {
    const nextPerm = share.permission === 'view_only' ? 'view_and_download' : 'view_only';
    try {
      await api.patch(`/documents/${shareDoc.id}/shares/${share._id}`, { permission: nextPerm });
      addToast(`Updated permission to ${nextPerm.replace(/_/g, ' ')}`, 'success');
      const { data } = await api.get(`/documents/${shareDoc.id}/shares`);
      setDocShares(data.shares || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to update permission', 'error');
    }
  };

  const handleRevokeShare = async (share) => {
    try {
      await api.delete(`/documents/${shareDoc.id}/shares/${share._id}`);
      addToast('Access revoked immediately. Subsequent requests are blocked.', 'success');
      const { data } = await api.get(`/documents/${shareDoc.id}/shares`);
      setDocShares(data.shares || []);
      fetchDocuments();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to revoke share', 'error');
    }
  };

  const handleOpenPreview = async (doc) => {
    setPreviewDoc(doc);
    setPreviewBlobUrl('');
    setPreviewText('');
    setPreviewLoading(true);
    try {
      const response = await api.get(`/documents/${doc.id}/view`, {
        responseType: 'blob',
      });
      const blob = response.data;
      if (doc.extension === 'txt' || doc.extension === 'md' || doc.mimeType === 'text/plain') {
        const text = await blob.text();
        setPreviewText(text);
      } else {
        const url = URL.createObjectURL(blob);
        setPreviewBlobUrl(url);
      }
    } catch (err) {
      addToast(err.response?.data?.error || 'Access denied or preview failed', 'error');
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl('');
    setPreviewText('');
    setPreviewDoc(null);
  };

  const handleDownload = async (doc) => {
    try {
      const response = await api.get(`/documents/${doc.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName || doc.title;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast('Authorized download started', 'success');
    } catch (err) {
      let msg = 'Download prohibited by authorization or DLP policy';
      if (err.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text());
          msg = parsed.error || msg;
        } catch {
          // ignore
        }
      }
      addToast(msg, 'error');
    }
  };

  const handleDeleteDoc = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/documents/${deleteTarget.id}`);
      addToast('Document deleted and active shares revoked', 'success');
      setDeleteTarget(null);
      fetchDocuments();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to delete document', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      header: 'Name',
      render: (doc) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-navy-900/5 border border-surface-border flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-navy-900" />
          </div>
          <div>
            <div className="font-semibold text-navy-900">{doc.title}</div>
            <div className="text-xs text-slate-500">
              {doc.originalName} • .{doc.extension}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Classification',
      render: (doc) => <Badge tone={classificationTone(doc.classification)}>{doc.classification}</Badge>,
    },
    {
      key: 'sizeBytes',
      header: 'Size',
      render: (doc) => <span className="text-xs font-mono text-slate-600">{formatBytes(doc.sizeBytes)}</span>,
    },
    {
      key: 'updatedAt',
      header: 'Added / Modified',
      render: (doc) => (
        <span className="text-xs text-slate-600">{new Date(doc.updatedAt).toLocaleDateString()}</span>
      ),
    },
    {
      key: 'expiresAt',
      header: 'Expiry',
      render: (doc) => (
        <span className="text-xs text-slate-500">
          {doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString() : 'No Expiry'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (doc) => <Badge tone={statusTone(doc.status)}>{doc.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (doc) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => handleOpenPreview(doc)} title="View Securely">
            <Eye className="w-3.5 h-3.5" />
            View
          </Button>
          {doc.canShare && (
            <Button size="sm" variant="outline" onClick={() => openShareModal(doc)} title="Share & Revoke">
              <Share2 className="w-3.5 h-3.5" />
              Share
            </Button>
          )}
          {doc.canDownload && (
            <Button size="sm" variant="outline" onClick={() => handleDownload(doc)} title="Download">
              <Download className="w-3.5 h-3.5" />
            </Button>
          )}
          {doc.canDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="text-rose-600 hover:bg-rose-50"
              onClick={() => setDeleteTarget(doc)}
              title="Delete Document"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Documents</h1>
          <p className="text-sm text-slate-500 mt-0.5">Secure Access to Confidential Documents</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setRequestOpen(true)}>
            <Inbox className="w-4 h-4" />
            Request Document
          </Button>
          <Button variant="navy" onClick={() => setNewDocOpen(true)}>
            <Plus className="w-4 h-4" />
            New Document
          </Button>
          <Button variant="primary" onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" />
            Upload Document
          </Button>
        </div>
      </div>

      {/* Tabs & Filters */}
      <Card>
        <div className="px-4 pt-3 border-b border-surface-border flex flex-wrap gap-1">
          {[
            { id: 'mine', label: 'My & Library Documents' },
            { id: 'shared_by_me', label: 'Shared by Me' },
            { id: 'shared_with_me', label: 'Shared With Me' },
            { id: 'all', label: 'All Documents' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => handleTabChange(t.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id
                ? 'border-shield-orange text-navy-900'
                : 'border-transparent text-slate-500 hover:text-navy-900'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 border-b border-surface-border bg-surface-page/50 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30"
            />
          </div>

          <Select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>

          <Select value={classification} onChange={(e) => setClassification(e.target.value)}>
            <option value="">All Classifications</option>
            <option value="Public">Public</option>
            <option value="Internal">Internal</option>
            <option value="Confidential">Confidential</option>
            <option value="Highly Confidential">Highly Confidential</option>
          </Select>

          <Select value={fileType} onChange={(e) => setFileType(e.target.value)}>
            <option value="">All File Types</option>
            {['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg', 'txt'].map((ext) => (
              <option key={ext} value={ext}>
                .{ext.toUpperCase()}
              </option>
            ))}
          </Select>

          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {['Draft', 'Final', 'Shared', 'Expired', 'Revoked'].map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading documents...</div>
        ) : (
          <DataTable
            columns={columns}
            rows={documents}
            emptyMessage="No authorized documents match your current filters."
          />
        )}
      </Card>

      {/* New Document Modal */}
      <Modal
        open={newDocOpen}
        onClose={() => setNewDocOpen(false)}
        title="Create Secure Document"
        subtitle="Authored documents are stored privately and encrypted/hash-verified by backend"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateNewDoc} className="space-y-4">
          <Input
            label="Document Title"
            required
            value={newDocForm.title}
            onChange={(e) => setNewDocForm({ ...newDocForm, title: e.target.value })}
          />
          <div className="grid sm:grid-cols-3 gap-3">
            <Select
              label="Classification"
              value={newDocForm.classification}
              onChange={(e) => setNewDocForm({ ...newDocForm, classification: e.target.value })}
            >
              <option value="Public">Public</option>
              <option value="Internal">Internal</option>
              <option value="Confidential">Confidential</option>
              <option value="Highly Confidential">Highly Confidential</option>
            </Select>
            <Select
              label="Status"
              value={newDocForm.status}
              onChange={(e) => setNewDocForm({ ...newDocForm, status: e.target.value })}
            >
              <option value="Draft">Draft</option>
              <option value="Final">Final</option>
            </Select>
            <Input
              label="Expiry Date (Optional)"
              type="date"
              value={newDocForm.expiresAt}
              onChange={(e) => setNewDocForm({ ...newDocForm, expiresAt: e.target.value })}
            />
          </div>
          <Input
            label="Description"
            value={newDocForm.description}
            onChange={(e) => setNewDocForm({ ...newDocForm, description: e.target.value })}
          />
          <Textarea
            label="Document Content"
            rows={6}
            required
            placeholder="Enter confidential document body..."
            value={newDocForm.content}
            onChange={(e) => setNewDocForm({ ...newDocForm, content: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setNewDocOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Private Document
            </Button>
          </div>
        </form>
      </Modal>

      {/* Upload Document Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document to Private Vault"
        subtitle="Supported: PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG"
      >
        <form onSubmit={handleUploadDoc} className="space-y-4">
          <Input
            label="Document Title (Optional)"
            placeholder="Defaults to filename"
            value={uploadForm.title}
            onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Select
              label="Classification"
              value={uploadForm.classification}
              onChange={(e) => setUploadForm({ ...uploadForm, classification: e.target.value })}
            >
              <option value="Public">Public</option>
              <option value="Internal">Internal</option>
              <option value="Confidential">Confidential</option>
              <option value="Highly Confidential">Highly Confidential</option>
            </Select>
            <Input
              label="Expiry Date (Optional)"
              type="date"
              value={uploadForm.expiresAt}
              onChange={(e) => setUploadForm({ ...uploadForm, expiresAt: e.target.value })}
            />
          </div>
          <Input
            label="Description"
            value={uploadForm.description}
            onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select File</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt"
              onChange={(e) => setUploadForm({ ...uploadForm, file: e.target.files?.[0] || null })}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-navy-900 file:text-white file:text-xs file:font-semibold hover:file:bg-navy-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Upload Privately
            </Button>
          </div>
        </form>
      </Modal>

      {/* Request Document Modal */}
      <Modal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Request Document Access"
        subtitle="Submit an audited access or document upload request"
      >
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <Input
            label="Document Title / Topic"
            required
            value={reqForm.requestedTitle}
            onChange={(e) => setReqForm({ ...reqForm, requestedTitle: e.target.value })}
          />
          <Input
            label="Target Owner Email (Optional)"
            type="email"
            placeholder="owner@validshield.io"
            value={reqForm.targetOwnerEmail}
            onChange={(e) => setReqForm({ ...reqForm, targetOwnerEmail: e.target.value })}
          />
          <Select
            label="Requested Permission"
            value={reqForm.requestedPermission}
            onChange={(e) => setReqForm({ ...reqForm, requestedPermission: e.target.value })}
          >
            <option value="view_only">View Only</option>
            <option value="view_and_download">View and Download</option>
          </Select>
          <Textarea
            label="Business Justification"
            rows={3}
            required
            value={reqForm.reason}
            onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRequestOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Share & Immediate Revocation Modal */}
      <Modal
        open={Boolean(shareDoc)}
        onClose={() => setShareDoc(null)}
        title={`Share & Access Control — ${shareDoc?.title || ''}`}
        subtitle="Zero-Trust permission management with instant revocation"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5">
          <Alert type="warning" title="Immediate Revocation & Download Limitation">
            Revoking a share immediately blocks every subsequent view and download request on the
            backend. However, files previously downloaded to a recipient&apos;s local device cannot
            be remotely deleted — use <strong>View Only</strong> for sensitive records.
          </Alert>

          <form onSubmit={handleShareSubmit} className="p-4 rounded-xl bg-surface-page border border-surface-border space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-navy-900">
              Grant New Access
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <Select
                label="Recipient"
                required
                value={shareForm.recipientId}
                onChange={(e) => setShareForm({ ...shareForm, recipientId: e.target.value })}
              >
                <option value="">Select user...</option>
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.email})
                  </option>
                ))}
              </Select>
              <Select
                label="Permission"
                value={shareForm.permission}
                onChange={(e) => setShareForm({ ...shareForm, permission: e.target.value })}
              >
                <option value="view_only">View Only</option>
                <option value="view_and_download">View and Download</option>
              </Select>
              <Input
                label="Expires At (Optional)"
                type="date"
                value={shareForm.expiresAt}
                onChange={(e) => setShareForm({ ...shareForm, expiresAt: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Checkbox
                label="Require Admin Approval before activation"
                checked={shareForm.requiresApproval}
                onChange={(e) => setShareForm({ ...shareForm, requiresApproval: e.target.checked })}
              />
              <Button type="submit" loading={submitting}>
                Grant Access
              </Button>
            </div>
          </form>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Sharing History & Active Permissions
            </h4>
            <div className="border border-surface-border rounded-xl divide-y divide-surface-border">
              {docShares.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">No sharing records yet.</div>
              ) : (
                docShares.map((s) => (
                  <div key={s._id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-navy-900">
                        {s.recipientId?.name || 'User'}{' '}
                        <span className="text-xs text-slate-500">({s.recipientId?.email})</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                        <Badge tone={s.permission === 'view_only' ? 'teal' : 'orange'}>
                          {s.permission === 'view_only' ? 'View Only' : 'View & Download'}
                        </Badge>
                        {s.expiresAt && (
                          <span className="text-[11px] text-slate-500">
                            Expires {new Date(s.expiresAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {s.status === 'active' && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleSharePermission(s)}
                        >
                          Switch to {s.permission === 'view_only' ? 'Download' : 'View Only'}
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleRevokeShare(s)}>
                          <Ban className="w-3.5 h-3.5" />
                          Revoke Now
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* Secure Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={closePreview}
        title={`Secure Preview — ${previewDoc?.title || ''}`}
        subtitle={`Classification: ${previewDoc?.classification || ''} • Streamed via authorized backend gate`}
        maxWidth="max-w-4xl"
      >
        {previewLoading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Streaming protected document from private storage...
          </div>
        ) : (
          <div className="relative rounded-xl border border-surface-border bg-surface-page overflow-hidden min-h-[380px]">
            {previewDoc?.watermarkRequired && (
              <div className="pointer-events-none sticky top-0 z-10 bg-amber-50/90 border-b border-amber-200 px-3 py-1.5 text-[11px] text-amber-900 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  DLP Watermark Active: {user?.email}
                </span>
                <span className="font-mono">{new Date().toISOString()}</span>
              </div>
            )}

            {previewText ? (
              <pre className="p-5 text-sm font-mono whitespace-pre-wrap text-slate-800 max-h-[60vh] overflow-y-auto">
                {previewText}
              </pre>
            ) : previewBlobUrl ? (
              previewDoc?.mimeType?.startsWith('image/') ? (
                <div className="p-4 flex justify-center">
                  <img src={previewBlobUrl} alt={previewDoc.title} className="max-h-[60vh] rounded-lg" />
                </div>
              ) : previewDoc?.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewBlobUrl}
                  title={previewDoc.title}
                  className="w-full h-[65vh] border-0"
                />
              ) : (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Binary Office format (<strong>.{previewDoc?.extension}</strong>) verified and
                    accessible.
                  </p>
                  {previewDoc?.canDownload && (
                    <Button onClick={() => handleDownload(previewDoc)}>Download Authorized Copy</Button>
                  )}
                </div>
              )
            ) : null}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteDoc}
        loading={submitting}
        title="Delete Private Document"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? All active shares will be revoked immediately and the private binary will be removed.`}
        confirmLabel="Delete Document"
      />
    </div>
  );
}
