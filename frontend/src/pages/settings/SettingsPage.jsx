import React, { useEffect, useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import {
  User,
  KeyRound,
  Award,
  FileCheck2,
  Printer,
  FileCog,
  Monitor,
  ScanFace,
  ShieldCheck,
  Network,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Input, Select, Checkbox, Textarea } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';

export function SettingsPage() {
  const { user, mfaDevices, refreshMe } = useAuth();
  const { addToast } = useToast();

  const [activePanel, setActivePanel] = useState('profile');
  const [policy, setPolicy] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Account password & MFA states
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [totpEnroll, setTotpEnroll] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);

  // Verification panel state
  const [verifyReqId, setVerifyReqId] = useState('');
  const [verifyOutput, setVerifyOutput] = useState(null);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settingsRes, certsRes, sessRes] = await Promise.all([
        api.get('/settings'),
        api.get('/signing/certificates'),
        api.get('/auth/sessions'),
      ]);
      setPolicy(settingsRes.data.policy);
      setCertificates(certsRes.data.certificates || []);
      setSessions(sessRes.data.sessions || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/auth/change-password', pwdForm);
      addToast('Password changed securely', 'success');
      setPwdForm({ currentPassword: '', newPassword: '' });
      await refreshMe();
    } catch (err) {
      addToast(err.response?.data?.error || 'Password change failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStartTotp = async () => {
    try {
      const { data } = await api.post('/auth/mfa/enroll', { label: 'Google Authenticator' });
      setTotpEnroll(data);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to initialize TOTP', 'error');
    }
  };

  const handleConfirmTotp = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/auth/mfa/enroll/confirm', {
        deviceId: totpEnroll.deviceId,
        code: totpCode,
      });
      setRecoveryCodes(data.recoveryCodes || []);
      setTotpEnroll(null);
      setTotpCode('');
      addToast('Google Authenticator TOTP enabled!', 'success');
      await refreshMe();
    } catch (err) {
      addToast(err.response?.data?.error || 'Invalid TOTP code', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterPasskey = async () => {
    setSaving(true);
    try {
      const { data: options } = await api.post('/auth/webauthn/register/options');
      const attResp = await startRegistration({ optionsJSON: options });
      await api.post('/auth/webauthn/register/verify', {
        response: attResp,
        label: 'Browser FIDO2 Passkey',
      });
      addToast('FIDO2 Passkey registered successfully', 'success');
      await refreshMe();
    } catch (err) {
      addToast(err.response?.data?.error || err.message || 'Passkey registration cancelled/failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      addToast('Session revoked', 'success');
      loadAll();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to revoke session', 'error');
    }
  };

  const handleIssueCertificate = async () => {
    setSaving(true);
    try {
      await api.post('/signing/certificates', {});
      addToast('Ed25519 signing certificate issued', 'success');
      loadAll();
    } catch (err) {
      addToast(err.response?.data?.error || 'Certificate issuance failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeCertificate = async (id) => {
    try {
      await api.post(`/signing/certificates/${id}/revoke`);
      addToast('Certificate revoked', 'success');
      loadAll();
    } catch (err) {
      addToast(err.response?.data?.error || 'Revocation failed', 'error');
    }
  };

  const handleVerifySignature = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.get(`/signing/requests/${verifyReqId}/verify`);
      setVerifyOutput(data);
    } catch (err) {
      addToast(err.response?.data?.error || 'Signature verification failed', 'error');
    }
  };

  const saveAuthenticationPolicy = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch('/settings/authentication', policy.authentication);
      setPolicy(data.policy);
      addToast('Authentication policy updated', 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to update policy', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveDocumentPolicy = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch('/settings/document-policy', policy.documentPolicy);
      setPolicy(data.policy);
      addToast('Document & Editor Hub policy updated', 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to update document policy', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveSecuritySection = async (sectionKey) => {
    setSaving(true);
    try {
      const { data } = await api.patch('/settings/security', { [sectionKey]: policy[sectionKey] });
      setPolicy(data.policy);
      addToast('Security configuration saved', 'success');
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to save security setting', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !policy) return <LoadingSpinner label="Loading security configuration..." />;

  const accountItems = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'authentication', label: 'Authentication', icon: KeyRound },
    { id: 'certificates', label: 'Certificates', icon: Award },
    { id: 'verification', label: 'Verification', icon: FileCheck2 },
    { id: 'print_layout', label: 'Signing Print Layout', icon: Printer },
  ];

  const systemItems = [
    { id: 'doc_hub', label: 'Document & Editor Hub', icon: FileCog },
    { id: 'dlp', label: 'Desktop Client & DLP Policy', icon: MonitorShieldFallback },
    { id: 'face', label: 'Face Policy', icon: ScanFace },
    { id: 'admin_cap', label: 'Admin Capabilities', icon: ShieldCheck },
    { id: 'ip_binding', label: 'IP Binding Policy', icon: Network },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Security Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your personal credentials and enterprise zero-trust policies
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Navigation Column */}
        <Card className="lg:col-span-4 xl:col-span-3 p-4 space-y-5 h-fit">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-2">
              A. Your Account
            </div>
            <div className="space-y-1">
              {accountItems.map((it) => {
                const Icon = it.icon;
                return (
                  <button
                    key={it.id}
                    onClick={() => setActivePanel(it.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePanel === it.id
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-700 hover:bg-surface-muted'
                      }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{it.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isSuperAdmin && (
            <div className="pt-3 border-t border-surface-border">
              <div className="text-[11px] font-bold uppercase tracking-wider text-shield-orange px-2 mb-2">
                B. System (Super Admin)
              </div>
              <div className="space-y-1">
                {systemItems.map((it) => {
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.id}
                      onClick={() => setActivePanel(it.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePanel === it.id
                        ? 'bg-navy-900 text-white'
                        : 'text-slate-700 hover:bg-surface-muted'
                        }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{it.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {/* Active Panel */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          {activePanel === 'profile' && (
            <Card>
              <CardHeader title="Account Profile" subtitle="Identity & zero-trust posture" />
              <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-surface-page border border-surface-border">
                  <div className="text-xs text-slate-500">Full Name</div>
                  <div className="font-semibold text-navy-900 mt-1">{user?.name}</div>
                </div>
                <div className="p-4 rounded-xl bg-surface-page border border-surface-border">
                  <div className="text-xs text-slate-500">Email Address</div>
                  <div className="font-mono font-semibold text-navy-900 mt-1">{user?.email}</div>
                </div>
                <div className="p-4 rounded-xl bg-surface-page border border-surface-border">
                  <div className="text-xs text-slate-500">Assigned Role</div>
                  <div className="mt-1">
                    <Badge tone="navy">{user?.role}</Badge>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-surface-page border border-surface-border">
                  <div className="text-xs text-slate-500">Account & MFA Status</div>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge tone={statusTone(user?.status)}>{user?.status}</Badge>
                    <Badge tone={user?.mfaEnabled ? 'emerald' : 'amber'}>
                      MFA {user?.mfaEnabled ? 'Enabled' : 'Not Configured'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activePanel === 'authentication' && (
            <>
              <Card>
                <CardHeader
                  title="Multi-Factor Authentication (TOTP & WebAuthn Passkeys)"
                  subtitle="Protect your account with Google Authenticator or FIDO2 hardware keys"
                />
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="teal" onClick={handleStartTotp}>
                      Enroll Google Authenticator (TOTP)
                    </Button>
                    <Button variant="navy" onClick={handleRegisterPasskey} loading={saving}>
                      Register FIDO2 Passkey
                    </Button>
                  </div>

                  {totpEnroll && (
                    <form
                      onSubmit={handleConfirmTotp}
                      className="p-4 rounded-xl bg-surface-page border border-surface-border space-y-3"
                    >
                      <div className="text-sm font-semibold text-navy-900">
                        Scan QR Code in Google Authenticator
                      </div>
                      <div className="flex flex-wrap items-center gap-4">
                        <img
                          src={totpEnroll.qrCodeDataUrl}
                          alt="TOTP QR Code"
                          className="w-36 h-36 rounded-lg border border-surface-border bg-white p-1"
                        />
                        <div className="space-y-2 flex-1 min-w-[200px]">
                          <div className="text-xs text-slate-600">
                            Manual secret:{' '}
                            <code className="font-mono bg-white px-2 py-0.5 rounded border">
                              {totpEnroll.manualSecret}
                            </code>
                          </div>
                          <Input
                            label="Enter 6-digit Verification Code"
                            required
                            maxLength={6}
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value)}
                          />
                          <Button type="submit" loading={saving}>
                            Verify & Enable TOTP
                          </Button>
                        </div>
                      </div>
                    </form>
                  )}

                  {recoveryCodes.length > 0 && (
                    <Alert type="warning" title="Save Your Single-Use Recovery Codes">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 font-mono text-xs">
                        {recoveryCodes.map((c) => (
                          <div key={c} className="bg-white px-2 py-1 rounded border border-amber-300">
                            {c}
                          </div>
                        ))}
                      </div>
                    </Alert>
                  )}

                  {mfaDevices.length > 0 && (
                    <div className="border border-surface-border rounded-xl divide-y divide-surface-border">
                      {mfaDevices.map((d) => (
                        <div key={d._id} className="p-3 flex items-center justify-between text-sm">
                          <div>
                            <div className="font-medium text-navy-900">{d.label}</div>
                            <div className="text-xs text-slate-500 uppercase">{d.type}</div>
                          </div>
                          <Badge tone="emerald">{d.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader title="Change Password" />
                <CardContent>
                  <form onSubmit={handlePasswordChange} className="grid sm:grid-cols-2 gap-4 items-end">
                    <Input
                      label="Current Password"
                      type="password"
                      required
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                    />
                    <Input
                      label="New Password"
                      type="password"
                      required
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                    />
                    <div>
                      <Button type="submit" loading={saving}>
                        Update Password
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader title="Authentication History & Active Sessions" />
                <div className="divide-y divide-surface-border">
                  {sessions.map((s) => (
                    <div key={s.sessionId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-mono text-xs text-navy-900">
                          {s.ipAddress} • MFA: {s.mfaMethodUsed} {s.isCurrent ? '(Current)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-md">{s.userAgent}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={s.revokedAt ? 'rose' : 'emerald'}>
                          {s.revokedAt ? 'Revoked' : 'Active'}
                        </Badge>
                        {!s.revokedAt && (
                          <Button size="sm" variant="outline" onClick={() => handleRevokeSession(s.sessionId)}>
                            Revoke
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {isSuperAdmin && (
                <Card>
                  <CardHeader title="Organization Authentication Policy (Super Admin)" />
                  <CardContent className="space-y-4">
                    <div className="grid sm:grid-cols-3 gap-3">
                      <Input
                        label="Min Password Length"
                        type="number"
                        value={policy.authentication.minPasswordLength}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            authentication: {
                              ...policy.authentication,
                              minPasswordLength: Number(e.target.value),
                            },
                          })
                        }
                      />
                      <Input
                        label="Session Duration (mins)"
                        type="number"
                        value={policy.authentication.sessionDurationMinutes}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            authentication: {
                              ...policy.authentication,
                              sessionDurationMinutes: Number(e.target.value),
                            },
                          })
                        }
                      />
                      <Input
                        label="Max Failed Logins"
                        type="number"
                        value={policy.authentication.maxFailedLoginAttempts}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            authentication: {
                              ...policy.authentication,
                              maxFailedLoginAttempts: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                    <Checkbox
                      label="Require MFA for Super Admins"
                      checked={policy.authentication.requireMfaForSuperAdmin}
                      onChange={(e) =>
                        setPolicy({
                          ...policy,
                          authentication: {
                            ...policy.authentication,
                            requireMfaForSuperAdmin: e.target.checked,
                          },
                        })
                      }
                    />
                    <Button onClick={saveAuthenticationPolicy} loading={saving}>
                      Save Authentication Policy
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {activePanel === 'certificates' && (
            <Card>
              <CardHeader
                title="Signing Certificates (Ed25519)"
                subtitle="Cryptographic identity certificates for document signing"
                action={
                  <Button variant="teal" onClick={handleIssueCertificate} loading={saving}>
                    Issue New Certificate
                  </Button>
                }
              />
              <div className="divide-y divide-surface-border">
                {certificates.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500 text-center">No certificates issued yet.</div>
                ) : (
                  certificates.map((c) => (
                    <div key={c._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-semibold text-navy-900">{c.commonName}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {c.serialNumber} • {c.algorithm} • Expires {new Date(c.expiresAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={statusTone(c.status)}>{c.status}</Badge>
                        {c.status === 'active' && (
                          <Button size="sm" variant="danger" onClick={() => handleRevokeCertificate(c._id)}>
                            Revoke
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}

          {activePanel === 'verification' && (
            <Card>
              <CardHeader
                title="Cryptographic Signature Verification"
                subtitle="Verify Ed25519 document signatures against SHA-256 document digests"
              />
              <CardContent className="space-y-4">
                <form onSubmit={handleVerifySignature} className="flex flex-wrap gap-3 items-end">
                  <Input
                    label="Signing Request ID"
                    className="flex-1 min-w-[240px]"
                    placeholder="Paste signing request ID from Signing module"
                    required
                    value={verifyReqId}
                    onChange={(e) => setVerifyReqId(e.target.value)}
                  />
                  <Button type="submit">Verify Signature</Button>
                </form>
                {verifyOutput && (
                  <Alert
                    type={verifyOutput.verified ? 'success' : 'error'}
                    title={verifyOutput.verified ? 'Cryptographic Signature Valid' : 'Verification Failed'}
                  >
                    Serial: {verifyOutput.certificateSerial} • Hash Matches Document:{' '}
                    {String(verifyOutput.hashMatchesCurrentDoc)} • Certificate Active:{' '}
                    {String(verifyOutput.certificateActive)}
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}

          {activePanel === 'print_layout' && (
            <Card>
              <CardHeader title="Signing Print Layout" subtitle="Audit metadata rendered on signed print outputs" />
              <CardContent className="space-y-3">
                <Checkbox
                  label="Include classification & signer watermark"
                  checked={policy.signingPrintLayout?.includeWatermark}
                  disabled={!isSuperAdmin}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signingPrintLayout: {
                        ...policy.signingPrintLayout,
                        includeWatermark: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Include cryptographic timestamp footer"
                  checked={policy.signingPrintLayout?.includeTimestampFooter}
                  disabled={!isSuperAdmin}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signingPrintLayout: {
                        ...policy.signingPrintLayout,
                        includeTimestampFooter: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Include signer certificate serial ID"
                  checked={policy.signingPrintLayout?.includeSignerCertificateId}
                  disabled={!isSuperAdmin}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      signingPrintLayout: {
                        ...policy.signingPrintLayout,
                        includeSignerCertificateId: e.target.checked,
                      },
                    })
                  }
                />
                {isSuperAdmin && (
                  <Button onClick={() => saveSecuritySection('signingPrintLayout')} loading={saving}>
                    Save Print Layout
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && activePanel === 'doc_hub' && (
            <Card>
              <CardHeader title="Document & Editor Hub Policy" subtitle="Upload limits, allowed formats, and retention" />
              <CardContent className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-3">
                  <Input
                    label="Max Upload Size (MB)"
                    type="number"
                    value={policy.documentPolicy.maxUploadSizeMb}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        documentPolicy: {
                          ...policy.documentPolicy,
                          maxUploadSizeMb: Number(e.target.value),
                        },
                      })
                    }
                  />
                  <Input
                    label="Retention Days"
                    type="number"
                    value={policy.documentPolicy.retentionDays}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        documentPolicy: {
                          ...policy.documentPolicy,
                          retentionDays: Number(e.target.value),
                        },
                      })
                    }
                  />
                  <Select
                    label="Default Classification"
                    value={policy.documentPolicy.defaultClassification}
                    onChange={(e) =>
                      setPolicy({
                        ...policy,
                        documentPolicy: {
                          ...policy.documentPolicy,
                          defaultClassification: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="Public">Public</option>
                    <option value="Internal">Internal</option>
                    <option value="Confidential">Confidential</option>
                    <option value="Highly Confidential">Highly Confidential</option>
                  </Select>
                </div>
                <Input
                  label="Allowed Extensions (comma-separated)"
                  value={(policy.documentPolicy.allowedExtensions || []).join(', ')}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      documentPolicy: {
                        ...policy.documentPolicy,
                        allowedExtensions: e.target.value
                          .split(',')
                          .map((s) => s.trim().toLowerCase())
                          .filter(Boolean),
                      },
                    })
                  }
                />
                <Checkbox
                  label="Require Admin Approval for Highly Confidential Shares"
                  checked={policy.documentPolicy.requireApprovalForExternalOrHighClass}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      documentPolicy: {
                        ...policy.documentPolicy,
                        requireApprovalForExternalOrHighClass: e.target.checked,
                      },
                    })
                  }
                />
                <Button onClick={saveDocumentPolicy} loading={saving}>
                  Save Document Policy
                </Button>
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && activePanel === 'dlp' && (
            <Card>
              <CardHeader title="Desktop Client & DLP Policy" subtitle="Workstation trust & data loss prevention" />
              <CardContent className="space-y-4">
                <Alert type="info" title="Enforcement Boundary Notice">
                  Backend download restrictions, preview watermarks, and trusted device gates are
                  actively enforced by the Express API. OS-level clipboard and print blocking require
                  the ValidShield Desktop Agent companion app.
                </Alert>
                <Checkbox
                  label="Require Enrolled Trusted Workstation + Step-Up for Super Admin Actions"
                  checked={policy.dlpPolicy.requireTrustedDeviceForSuperAdmin}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      dlpPolicy: {
                        ...policy.dlpPolicy,
                        requireTrustedDeviceForSuperAdmin: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Restrict Direct Download for Highly Confidential Documents"
                  checked={policy.dlpPolicy.restrictDownloadForHighlyConfidential}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      dlpPolicy: {
                        ...policy.dlpPolicy,
                        restrictDownloadForHighlyConfidential: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Render Watermark Overlay on Document Previews"
                  checked={policy.dlpPolicy.watermarkPreviews}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      dlpPolicy: { ...policy.dlpPolicy, watermarkPreviews: e.target.checked },
                    })
                  }
                />
                <Button onClick={() => saveSecuritySection('dlpPolicy')} loading={saving}>
                  Save DLP Policy
                </Button>
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && activePanel === 'face' && (
            <Card>
              <CardHeader title="Face Verification Policy" subtitle="Companion mobile biometric configuration" />
              <CardContent className="space-y-4">
                <Alert type="warning" title="Native Companion Requirement">
                  Browser apps cannot verify face liveness securely via raw uploads. Enabling this
                  policy configures challenge-response requirements for the ValidShield Mobile
                  Companion app.
                </Alert>
                <Checkbox
                  label="Enable Optional Companion Mobile Face Verification"
                  checked={policy.facePolicy.enabled}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      facePolicy: { ...policy.facePolicy, enabled: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Require On-Device Liveness Check"
                  checked={policy.facePolicy.requireLivenessCheck}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      facePolicy: { ...policy.facePolicy, requireLivenessCheck: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Allow Fallback to TOTP or FIDO2 Passkey"
                  checked={policy.facePolicy.allowFallbackToTotpOrPasskey}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      facePolicy: {
                        ...policy.facePolicy,
                        allowFallbackToTotpOrPasskey: e.target.checked,
                      },
                    })
                  }
                />
                <Button onClick={() => saveSecuritySection('facePolicy')} loading={saving}>
                  Save Face Policy
                </Button>
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && activePanel === 'admin_cap' && (
            <Card>
              <CardHeader title="Admin Capabilities" subtitle="Delegate scoped privileges to Admin role" />
              <CardContent className="space-y-3">
                <Checkbox
                  label="Admins can create standard User accounts"
                  checked={policy.adminCapabilities.adminsCanCreateUsers}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      adminCapabilities: {
                        ...policy.adminCapabilities,
                        adminsCanCreateUsers: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Admins can suspend/activate standard User accounts"
                  checked={policy.adminCapabilities.adminsCanSuspendUsers}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      adminCapabilities: {
                        ...policy.adminCapabilities,
                        adminsCanSuspendUsers: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Admins can approve/reject document sharing requests"
                  checked={policy.adminCapabilities.adminsCanApproveShares}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      adminCapabilities: {
                        ...policy.adminCapabilities,
                        adminsCanApproveShares: e.target.checked,
                      },
                    })
                  }
                />
                <Checkbox
                  label="Admins can view scoped organization audit logs"
                  checked={policy.adminCapabilities.adminsCanViewScopedAuditLogs}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      adminCapabilities: {
                        ...policy.adminCapabilities,
                        adminsCanViewScopedAuditLogs: e.target.checked,
                      },
                    })
                  }
                />
                <Button onClick={() => saveSecuritySection('adminCapabilities')} loading={saving}>
                  Save Admin Capabilities
                </Button>
              </CardContent>
            </Card>
          )}

          {isSuperAdmin && activePanel === 'ip_binding' && (
            <Card>
              <CardHeader title="IP Binding Policy" subtitle="Restrict sessions to trusted network CIDR ranges" />
              <CardContent className="space-y-4">
                <Checkbox
                  label="Enable IP Range Enforcement"
                  checked={policy.ipBindingPolicy.enabled}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      ipBindingPolicy: { ...policy.ipBindingPolicy, enabled: e.target.checked },
                    })
                  }
                />
                <Checkbox
                  label="Enforce for Super Admin role only"
                  checked={policy.ipBindingPolicy.enforceForSuperAdminOnly}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      ipBindingPolicy: {
                        ...policy.ipBindingPolicy,
                        enforceForSuperAdminOnly: e.target.checked,
                      },
                    })
                  }
                />
                <Textarea
                  label="Allowed CIDR Ranges (one per line)"
                  rows={4}
                  value={(policy.ipBindingPolicy.allowedIpRanges || []).join('\n')}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      ipBindingPolicy: {
                        ...policy.ipBindingPolicy,
                        allowedIpRanges: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                />
                <Button onClick={() => saveSecuritySection('ipBindingPolicy')} loading={saving}>
                  Save IP Binding Policy
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function MonitorShieldFallback(props) {
  return <Monitor {...props} />;
}
