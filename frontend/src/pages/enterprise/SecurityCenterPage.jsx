import React, { useEffect, useState } from 'react';
import { Monitor, ShieldCheck, KeyRound, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusTone } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';

export function SecurityCenterPage() {
  const { user, session, refreshMe } = useAuth();
  const { addToast } = useToast();

  const [devices, setDevices] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [deviceName, setDeviceName] = useState('');
  const [platform, setPlatform] = useState('browser_webauthn');
  const [stepUpForm, setStepUpForm] = useState({ password: '', totpCode: '' });
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const [devRes, sessRes] = await Promise.all([
        api.get('/trusted-devices'),
        api.get('/auth/sessions'),
      ]);
      setDevices(devRes.data.devices || []);
      setSessions(sessRes.data.sessions || []);
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to load security center', 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEnrollDevice = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fp =
        sessionStorage.getItem('vs_device_fp') ||
        `fp-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`;
      sessionStorage.setItem('vs_device_fp', fp);

      await api.post('/trusted-devices', {
        deviceName,
        platform,
        deviceFingerprint: fp,
      });
      addToast('Trusted workstation enrolled for this session', 'success');
      setDeviceName('');
      await loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Device enrollment failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeDevice = async (id) => {
    try {
      await api.delete(`/trusted-devices/${id}`);
      addToast('Trusted workstation revoked', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Revocation failed', 'error');
    }
  };

  const handleStepUp = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/step-up', stepUpForm);
      addToast(data.message, 'success');
      setStepUpForm({ password: '', totpCode: '' });
      await refreshMe();
    } catch (err) {
      addToast(err.response?.data?.error || 'Step-up verification failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      addToast('Session terminated', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to terminate session', 'error');
    }
  };

  const stepUpActive =
    session?.privilegedUntil && new Date(session.privilegedUntil) > new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Security & Desktop Trust Center</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Trusted workstation enrollment, privileged step-up sessions, and active session control
        </p>
      </div>

      <Alert type="info" title="Desktop-Gated Super Admin & Port Isolation Architecture">
        Browser JavaScript alone cannot enforce hardware TPM key sealing or OS-level port isolation.
        ValidShield implements web-side workstation registration, short-lived privileged step-up
        tokens, and WebAuthn passkey verification, while native TPM attestation and loopback
        companion isolation (`127.0.0.1:47890`) are specified for the ValidShield Desktop Agent.
      </Alert>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Step-up authentication */}
        <Card>
          <CardHeader
            title="Privileged Step-Up Authentication"
            subtitle="Elevate current session for sensitive Super Admin operations"
            action={
              <Badge tone={stepUpActive ? 'emerald' : 'amber'}>
                {stepUpActive
                  ? `Active until ${new Date(session.privilegedUntil).toLocaleTimeString()}`
                  : 'Step-Up Required when Policy Active'}
              </Badge>
            }
          />
          <CardContent>
            <form onSubmit={handleStepUp} className="space-y-4">
              <Input
                label="Confirm Account Password"
                type="password"
                required
                value={stepUpForm.password}
                onChange={(e) => setStepUpForm({ ...stepUpForm, password: e.target.value })}
              />
              {user?.mfaEnabled && (
                <Input
                  label="Authenticator TOTP Code"
                  placeholder="123456"
                  maxLength={6}
                  required
                  value={stepUpForm.totpCode}
                  onChange={(e) => setStepUpForm({ ...stepUpForm, totpCode: e.target.value })}
                />
              )}
              <Button type="submit" variant="teal" loading={loading}>
                <KeyRound className="w-4 h-4" />
                Elevate Privileged Session
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Enroll Trusted Workstation */}
        <Card>
          <CardHeader
            title="Enroll Trusted Workstation"
            subtitle="Register this browser/workstation for desktop-gated verification"
          />
          <CardContent>
            <form onSubmit={handleEnrollDevice} className="space-y-4">
              <Input
                label="Workstation Name"
                placeholder="e.g. SecOps-MacBook-Pro-01"
                required
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
              />
              <Select
                label="Trust Mode"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
              >
                <option value="browser_webauthn">Web Browser / Passkey Trust</option>
                <option value="windows">Windows Workstation (Desktop Agent Planned)</option>
                <option value="macos">macOS Workstation (Desktop Agent Planned)</option>
                <option value="linux">Linux Workstation (Desktop Agent Planned)</option>
              </Select>
              <Button type="submit" variant="primary" loading={loading}>
                <Monitor className="w-4 h-4" />
                Enroll Workstation
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Enrolled Devices List */}
      <Card>
        <CardHeader title="Enrolled Trusted Devices" />
        <div className="divide-y divide-surface-border">
          {devices.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No trusted workstations enrolled.</div>
          ) : (
            devices.map((d) => (
              <div key={d._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-semibold text-navy-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-shield-teal" />
                    {d.deviceName}
                    <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Platform: {d.platform} • Fingerprint: <code className="font-mono">{d.deviceFingerprint.slice(0, 14)}...</code>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{d.postureSummary?.note}</div>
                </div>
                {d.status === 'active' && (
                  <Button size="sm" variant="danger" onClick={() => handleRevokeDevice(d._id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                    Revoke Device
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Active Sessions */}
      <Card>
        <CardHeader title="Active & Recent Sessions" />
        <div className="divide-y divide-surface-border">
          {sessions.map((s) => (
            <div key={s.sessionId} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-mono text-xs text-navy-900">
                  {s.ipAddress} • MFA: {s.mfaMethodUsed} {s.isCurrent ? '(Current Session)' : ''}
                </div>
                <div className="text-xs text-slate-500">
                  Opened {new Date(s.createdAt).toLocaleString()} • Expires {new Date(s.expiresAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={s.revokedAt ? 'rose' : 'emerald'}>
                  {s.revokedAt ? 'Revoked' : 'Active'}
                </Badge>
                {!s.revokedAt && (
                  <Button size="sm" variant="outline" onClick={() => handleRevokeSession(s.sessionId)}>
                    Revoke Session
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
