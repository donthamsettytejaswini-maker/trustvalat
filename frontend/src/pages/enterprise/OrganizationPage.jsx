import React, { useEffect, useState } from 'react';
import { Building2, Users, Plus } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input, Select, Checkbox } from '../../components/ui/FormControls';

export function OrganizationPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [org, setOrg] = useState(null);
  const [groups, setGroups] = useState([]);
  const [groupForm, setGroupForm] = useState({
    name: '',
    code: '',
    type: 'organizational_unit',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const loadOrg = async () => {
    try {
      const { data } = await api.get('/organizations');
      setOrg(data.organizations?.[0] || null);
      setGroups(data.groups || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load organization', 'error');
    }
  };

  useEffect(() => {
    loadOrg();
  }, []);

  const handleSaveOrg = async (e) => {
    e.preventDefault();
    if (!org) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/organizations/${org._id}`, {
        name: org.name,
        domain: org.domain,
        industry: org.industry,
        accessPolicies: org.accessPolicies,
      });
      setOrg(data.organization);
      addToast('Organization configuration updated', 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to update organization', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/organizations/groups', groupForm);
      addToast('Organizational unit / group created', 'success');
      setGroupForm({ name: '', code: '', type: 'organizational_unit', description: '' });
      loadOrg();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to create group', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Organization & Groups</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Tenant boundary isolation, departments, and organizational units
        </p>
      </div>

      {org && (
        <Card>
          <CardHeader
            title="Organization Profile & Access Policies"
            subtitle={`Tenant Slug: ${org.slug}`}
            action={<Badge tone="emerald">{org.status}</Badge>}
          />
          <CardContent>
            <form onSubmit={handleSaveOrg} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <Input
                  label="Organization Name"
                  value={org.name}
                  disabled={user?.role !== 'SUPER_ADMIN'}
                  onChange={(e) => setOrg({ ...org, name: e.target.value })}
                />
                <Input
                  label="Primary Domain"
                  value={org.domain || ''}
                  disabled={user?.role !== 'SUPER_ADMIN'}
                  onChange={(e) => setOrg({ ...org, domain: e.target.value })}
                />
                <Input
                  label="Industry"
                  value={org.industry || ''}
                  disabled={user?.role !== 'SUPER_ADMIN'}
                  onChange={(e) => setOrg({ ...org, industry: e.target.value })}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2">
                <Checkbox
                  label="Require MFA for all organization users"
                  checked={org.accessPolicies?.requireMfaForAllUsers}
                  disabled={user?.role !== 'SUPER_ADMIN'}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      accessPolicies: {
                        ...org.accessPolicies,
                        requireMfaForAllUsers: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Require approval for confidential sharing"
                  checked={org.accessPolicies?.requireApprovalForConfidentialShare}
                  disabled={user?.role !== 'SUPER_ADMIN'}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      accessPolicies: {
                        ...org.accessPolicies,
                        requireApprovalForConfidentialShare: e.target.checked,
                      },
                    })
                  }
                />
              </div>

              {user?.role === 'SUPER_ADMIN' && (
                <Button type="submit" loading={saving}>
                  <Building2 className="w-4 h-4" />
                  Save Organization Profile
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Organizational Units & Security Groups" />
          <div className="divide-y divide-surface-border">
            {groups.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 text-center">No groups configured.</div>
            ) : (
              groups.map((g) => (
                <div key={g._id} className="p-4 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-navy-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-shield-teal" />
                      {g.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{g.description || g.type}</div>
                  </div>
                  <Badge tone="navy">{g.code}</Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Create Organizational Unit / Group" />
          <CardContent>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <Input
                label="Group Name"
                required
                placeholder="e.g. Legal & Compliance"
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <Input
                  label="Group Code"
                  required
                  placeholder="LEGAL"
                  value={groupForm.code}
                  onChange={(e) => setGroupForm({ ...groupForm, code: e.target.value })}
                />
                <Select
                  label="Type"
                  value={groupForm.type}
                  onChange={(e) => setGroupForm({ ...groupForm, type: e.target.value })}
                >
                  <option value="organizational_unit">Organizational Unit</option>
                  <option value="department">Department</option>
                  <option value="security_group">Security Group</option>
                </Select>
              </div>
              <Input
                label="Description"
                value={groupForm.description}
                onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
              />
              <Button type="submit" variant="teal" loading={saving}>
                <Plus className="w-4 h-4" />
                Create Group
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
