import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, Search, Edit2, KeyRound, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge, statusTone } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Checkbox } from '../../components/ui/FormControls';

const MFA_OPTIONS = [
  { id: 'totp', label: 'Google Authenticator (TOTP)' },
  { id: 'desktop_agent', label: 'ValidShield Desktop Agent' },
  { id: 'mobile_biometric', label: 'Mobile Face Authentication' },
  { id: 'webauthn', label: 'ValidShield App (FIDO2 QR)' },
];

export function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    mobile: '',
    role: 'USER',
    groups: [],
    mustChangePassword: true,
    mfaRequired: false,
    allowedMfaMethods: ['totp'],
  });

  const [resetPwd, setResetPwd] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, orgRes] = await Promise.all([
        api.get('/users', { params: { search, role: roleFilter } }),
        api.get('/organizations'),
      ]);
      setUsers(usersRes.data.users || []);
      setGroups(orgRes.data.groups || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleMfaMethod = (id) => {
    setForm((prev) => ({
      ...prev,
      allowedMfaMethods: prev.allowedMfaMethods.includes(id)
        ? prev.allowedMfaMethods.filter((m) => m !== id)
        : [...prev.allowedMfaMethods, id],
    }));
  };

  const toggleGroup = (gid) => {
    setForm((prev) => ({
      ...prev,
      groups: prev.groups.includes(gid) ? prev.groups.filter((g) => g !== gid) : [...prev.groups, gid],
    }));
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/users', form);
      addToast('User account created securely', 'success');
      setCreateOpen(false);
      setForm({
        name: '',
        email: '',
        password: '',
        mobile: '',
        role: 'USER',
        groups: [],
        mustChangePassword: true,
        mfaRequired: false,
        allowedMfaMethods: ['totp'],
      });
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'User creation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (target, nextStatus) => {
    try {
      await api.patch(`/users/${target.id}/status`, { status: nextStatus });
      addToast(`User status updated to ${nextStatus}`, 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Status update failed', 'error');
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await api.patch(`/users/${editTarget.id}`, {
        name: editTarget.name,
        mobile: editTarget.mobile,
        role: editTarget.role,
        mustChangePassword: editTarget.mustChangePassword,
        mfaRequired: editTarget.mfaRequired,
      });
      addToast('User updated', 'success');
      setEditTarget(null);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Update failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/users/${resetTarget.id}/reset-password`, {
        newPassword: resetPwd,
        mustChangePassword: true,
      });
      addToast('Password reset and user flagged to change on next login', 'success');
      setResetTarget(null);
      setResetPwd('');
    } catch (err) {
      addToast(err.response?.data?.error || 'Password reset failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => <span className="font-semibold text-navy-900">{u.name}</span>,
    },
    { key: 'email', header: 'Email', render: (u) => <span className="text-xs font-mono">{u.email}</span> },
    { key: 'mobile', header: 'Mobile', render: (u) => <span className="text-xs text-slate-600">{u.mobile || '—'}</span> },
    {
      key: 'role',
      header: 'Role',
      render: (u) => (
        <Badge tone={u.role === 'SUPER_ADMIN' ? 'orange' : u.role === 'ADMIN' ? 'teal' : 'neutral'}>
          {u.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (u) => <Badge tone={statusTone(u.status)}>{u.status}</Badge>,
    },
    {
      key: 'mfaEnabled',
      header: 'MFA Status',
      render: (u) => (
        <Badge tone={u.mfaEnabled ? 'emerald' : u.mfaRequired ? 'amber' : 'neutral'}>
          {u.mfaEnabled ? 'Enabled' : u.mfaRequired ? 'Required' : 'Off'}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created Date',
      render: (u) => <span className="text-xs text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => setEditTarget({ ...u })}>
            <Edit2 className="w-3 h-3" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setResetTarget(u)} title="Reset Password">
            <KeyRound className="w-3 h-3" />
          </Button>
          {u.status === 'active' ? (
            <Button size="sm" variant="outline" onClick={() => handleUpdateStatus(u, 'suspended')}>
              Suspend
            </Button>
          ) : (
            <Button size="sm" variant="teal" onClick={() => handleUpdateStatus(u, 'active')}>
              Activate
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">User Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Role-based account provisioning, organizational groups, and MFA requirements
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <UserPlus className="w-4 h-4" />
          Create New User
        </Button>
      </div>

      <Card>
        <div className="p-4 border-b border-surface-border flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search name, email, or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30"
            />
          </div>
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-48">
            <option value="">All Roles</option>
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
            {currentUser?.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">SUPER_ADMIN</option>}
          </Select>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading directory...</div>
        ) : (
          <DataTable columns={columns} rows={users} />
        )}
      </Card>

      {/* Create New User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New User"
        subtitle="Provision an organization user with enforced password & MFA policies"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Full Name"
              placeholder="e.g. Jordan Blake"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Email Address"
              type="email"
              required
              placeholder="user@validshield.io"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Initial Password"
              type="password"
              required
              hint="Min 10 chars, uppercase, number, symbol"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input
              label="Mobile Number (Optional)"
              placeholder="+1-555-0144"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
          </div>

          <Select
            label="Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="USER">USER (Standard Workspace)</option>
            {currentUser?.role === 'SUPER_ADMIN' && (
              <>
                <option value="ADMIN">ADMIN (Scoped Administrator)</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN (Full System Authority)</option>
              </>
            )}
          </Select>

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Target Groups / Organizational Units
            </div>
            <div className="grid sm:grid-cols-2 gap-2 p-3 rounded-lg bg-surface-page border border-surface-border">
              {groups.length === 0 ? (
                <span className="text-xs text-slate-500">No organizational units created yet.</span>
              ) : (
                groups.map((g) => (
                  <Checkbox
                    key={g._id}
                    label={`${g.name} (${g.code})`}
                    checked={form.groups.includes(g._id)}
                    onChange={() => toggleGroup(g._id)}
                  />
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Checkbox
              label="Must Change Password on First Login"
              checked={form.mustChangePassword}
              onChange={(e) => setForm({ ...form, mustChangePassword: e.target.checked })}
            />
            <Checkbox
              label="Require MFA Enrollment"
              checked={form.mfaRequired}
              onChange={(e) => setForm({ ...form, mfaRequired: e.target.checked })}
            />
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-shield-teal" />
              MFA Methods
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-surface-page border border-surface-border">
              {MFA_OPTIONS.map((opt) => (
                <Checkbox
                  key={opt.id}
                  label={opt.label}
                  checked={form.allowedMfaMethods.includes(opt.id)}
                  onChange={() => toggleMfaMethod(opt.id)}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit User — ${editTarget?.email || ''}`}
      >
        {editTarget && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <Input
              label="Name"
              required
              value={editTarget.name}
              onChange={(e) => setEditTarget({ ...editTarget, name: e.target.value })}
            />
            <Input
              label="Mobile"
              value={editTarget.mobile || ''}
              onChange={(e) => setEditTarget({ ...editTarget, mobile: e.target.value })}
            />
            {currentUser?.role === 'SUPER_ADMIN' && (
              <Select
                label="Role"
                value={editTarget.role}
                onChange={(e) => setEditTarget({ ...editTarget, role: e.target.value })}
              >
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </Select>
            )}
            <Checkbox
              label="Must change password on next login"
              checked={editTarget.mustChangePassword}
              onChange={(e) => setEditTarget({ ...editTarget, mustChangePassword: e.target.checked })}
            />
            <Checkbox
              label="Require MFA"
              checked={editTarget.mfaRequired}
              onChange={(e) => setEditTarget({ ...editTarget, mfaRequired: e.target.checked })}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Admin Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.email || ''}`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Input
            label="New Temporary Password"
            type="password"
            required
            hint="User will be required to rotate on next login"
            value={resetPwd}
            onChange={(e) => setResetPwd(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Reset Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
