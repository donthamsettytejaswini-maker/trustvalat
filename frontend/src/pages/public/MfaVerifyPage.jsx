import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { startAuthentication } from '@simplewebauthn/browser';
import { ShieldCheck, KeyRound, Smartphone, Fingerprint, Monitor } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';
import { roleHomePath } from '../../routes/ProtectedRoute';

export function MfaVerifyPage() {
  const { user, mfaPending, verifyMfa, refreshMe, logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('totp');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTotpOrRecovery = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = mode === 'recovery' ? { recoveryCode } : { code };
      const res = await verifyMfa(payload);
      addToast('Multi-factor verification succeeded', 'success');
      navigate(roleHomePath(res.user?.role || user?.role));
    } catch (err) {
      setError(extractErrorMessage(err, 'MFA verification failed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasskey = async () => {
    setError('');
    setLoading(true);
    try {
      const { data: options } = await api.post('/auth/webauthn/auth/options');
      const assertion = await startAuthentication({ optionsJSON: options });
      const { data } = await api.post('/auth/webauthn/auth/verify', { response: assertion });
      await refreshMe();
      addToast('FIDO2 Passkey verified', 'success');
      navigate(roleHomePath(data.user?.role || user?.role));
    } catch (err) {
      setError(extractErrorMessage(err, 'Passkey verification failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 px-4">
      <div className="max-w-lg w-full mx-auto bg-white border border-surface-border rounded-2xl shadow-card overflow-hidden">
        <div className="bg-navy-900 px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-teal-300" />
            <h1 className="text-lg font-semibold">Two-Factor Verification Required</h1>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Authenticating session for <span className="font-mono text-white">{user?.email}</span>
          </p>
        </div>

        <div className="p-6 space-y-5">
          {error && <Alert type="error">{error}</Alert>}

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'totp', label: 'Authenticator', icon: Smartphone },
              { id: 'webauthn', label: 'FIDO2 Passkey', icon: KeyRound },
              { id: 'recovery', label: 'Recovery Code', icon: LockIconFallback },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-medium transition-colors ${mode === tab.id
                    ? 'bg-teal-50 border-shield-teal text-teal-900'
                    : 'bg-surface-page border-surface-border text-slate-600 hover:bg-surface-muted'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {mode === 'webauthn' ? (
            <div className="space-y-4 py-2">
              <Alert type="info" title="Anti-Phishing WebAuthn / FIDO2">
                Use your enrolled hardware security key or platform passkey. Cryptographic challenge
                signing binds directly to origin <code className="font-mono">{window.location.origin}</code>.
              </Alert>
              <Button onClick={handlePasskey} variant="teal" className="w-full" loading={loading}>
                Verify with FIDO2 Passkey
              </Button>
            </div>
          ) : (
            <form onSubmit={handleTotpOrRecovery} className="space-y-4">
              {mode === 'totp' ? (
                <Input
                  label="6-Digit Google Authenticator Code"
                  placeholder="123456"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              ) : (
                <Input
                  label="Single-Use MFA Recovery Code"
                  placeholder="XXXX-XXXX"
                  required
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                />
              )}
              <Button type="submit" variant="primary" className="w-full" loading={loading}>
                Verify & Unlock Session
              </Button>
            </form>
          )}

          {/* Companion Mobile & Desktop Agent Honest Architecture Box */}
          <div className="p-3.5 rounded-xl bg-surface-muted border border-surface-border space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-navy-900 flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-shield-teal" />
              Companion Biometric & Desktop Agent Options
            </div>
            <p>
              Mobile face biometrics and OS-level workstation attestation require the native
              ValidShield Mobile Companion or Desktop Agent performing cryptographic challenge
              signing. Browser sessions never accept simulated biometric approvals.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <Monitor className="w-3.5 h-3.5" />
              <span>Available configured methods: {(mfaPending?.methods || []).map((m) => m.type).join(', ') || 'TOTP / Passkey'}</span>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-surface-border text-xs">
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="text-slate-500 hover:text-slate-800 underline"
            >
              Cancel & Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LockIconFallback(props) {
  return <ShieldCheck {...props} />;
}
