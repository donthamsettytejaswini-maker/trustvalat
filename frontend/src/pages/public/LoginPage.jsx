import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input, Checkbox } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';
import { roleHomePath } from '../../routes/ProtectedRoute';

export function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login({ email, password, rememberMe });
      if (res.mfaRequired) {
        addToast('Primary credentials verified. Complete MFA verification.', 'info');
        navigate('/mfa-verify');
      } else {
        addToast(`Welcome back, ${res.user.name}`, 'success');
        navigate(roleHomePath(res.user.role));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Authentication failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('ValidShield!2026');
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-navy-900/90 border border-sky-400/30 flex items-center justify-center shadow-sm">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <span className="text-xl font-bold text-white">ValidShield</span>
          </Link>
          <p className="text-xs text-slate-200 mt-1.5"></p>
        </div>

        <div className="bg-surface-card backdrop-blur-md border border-surface-border rounded-2xl shadow-modal overflow-hidden">
          <div className="bg-navy-900/90 border-b border-sky-400/20 px-6 py-4 text-white">
            <h1 className="text-lg font-semibold flex items-center gap-2">
              <Lock className="w-4 h-4 text-cyan-300" />
              Enterprise Sign In
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">

            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && <Alert type="error">{error}</Alert>}

            <Input
              label="Email Address"
              type="email"
              required
              placeholder="name@company.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-8 text-slate-400 hover:text-slate-200"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <Checkbox
                label="Remember me"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <Link to="/forgot-password" className="text-xs font-medium text-cyan-300 hover:underline">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" variant="primary" className="w-full" loading={submitting}>
              Sign In to ValidShield
            </Button>

            <div className="pt-3 border-t border-surface-border">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Seeded Local Demo Accounts
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Super Admin', 'superadmin@validshield.io'],
                  ['Scoped Admin', 'admin@validshield.io'],
                  ['User (Alice)', 'alice@validshield.io'],
                  ['User (Bob)', 'bob@validshield.io'],
                ].map(([label, addr]) => (
                  <button
                    key={addr}
                    type="button"
                    onClick={() => quickFill(addr)}
                    className="px-2.5 py-1.5 text-left rounded-lg border border-surface-border bg-navy-900/75 hover:bg-navy-800 text-[11px] transition-colors"
                  >
                    <div className="font-semibold text-white">{label}</div>
                    <div className="font-mono text-slate-300 truncate">{addr}</div>
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-slate-200 mt-5">
          Need a standard workspace account?{' '}
          <Link to="/register" className="font-semibold text-cyan-300 hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}
