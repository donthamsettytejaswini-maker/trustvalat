import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Shield } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';

export function ForgotPasswordPage() {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devTokenNotice, setDevTokenNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      addToast(data.message, 'success');
      if (data.devResetToken) {
        setDevTokenNotice(data.devResetToken);
        setToken(data.devResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(extractErrorMessage(err, 'Request failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      addToast('Password reset successfully. All prior sessions revoked.', 'success');
      navigate('/login');
    } catch (err) {
      setError(extractErrorMessage(err, 'Reset failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 px-4">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-navy-900/90 border border-sky-400/30 flex items-center justify-center">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <span className="text-lg font-bold text-white">ValidShield</span>
          </Link>
        </div>

        <div className="bg-white border border-surface-border rounded-2xl shadow-card overflow-hidden">
          <div className="bg-navy-900 px-6 py-4 text-white">
            <h1 className="text-base font-semibold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-cyan-300" />
              Account Recovery & Password Reset
            </h1>
          </div>

          <div className="p-6 space-y-4">
            {error && <Alert type="error">{error}</Alert>}
            {devTokenNotice && (
              <Alert type="info" title="Development Mode Reset Token">
                Generated reset token for local testing: <code className="font-mono">{devTokenNotice}</code>
              </Alert>
            )}

            {step === 'request' ? (
              <form onSubmit={handleRequest} className="space-y-4">
                <Input
                  label="Registered Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" className="w-full" loading={loading}>
                  Request Password Reset
                </Button>
              </form>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <Input
                  label="Reset Token"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
                <Input
                  label="New Strong Password"
                  type="password"
                  required
                  hint="Min 10 chars, uppercase, number, special character"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button type="submit" className="w-full" loading={loading}>
                  Reset Password & Revoke Old Sessions
                </Button>
              </form>
            )}

            <div className="text-center pt-2">
              <Link to="/login" className="text-xs text-sky-600 hover:underline">
                Return to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
