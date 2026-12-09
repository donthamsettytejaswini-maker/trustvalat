import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormControls';
import { Alert } from '../../components/ui/Alert';
import { roleHomePath } from '../../routes/ProtectedRoute';

export function RegisterPage() {
  const { signup } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match');
    }
    setSubmitting(true);
    try {
      const res = await signup({
        name: form.name,
        email: form.email,
        mobile: form.mobile,
        password: form.password,
      });
      addToast('Account created securely', 'success');
      navigate(roleHomePath(res.user.role));
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-navy-900/90 border border-sky-400/30 flex items-center justify-center">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <span className="text-xl font-bold text-white">ValidShield</span>
          </Link>
        </div>

        <div className="bg-white border border-surface-border rounded-2xl shadow-card overflow-hidden">
          <div className="bg-navy-900 px-6 py-4 text-white">
            <h1 className="text-lg font-semibold flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-cyan-300" />
              Create User Account
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Self-registration issues a least-privilege Standard User account
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && <Alert type="error">{error}</Alert>}

            <Input
              label="Full Name"
              required
              placeholder="Jane Doe"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Work Email"
              type="email"
              required
              placeholder="jane@validshield.io"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Mobile Number (Optional)"
              placeholder="+1-555-0199"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
            <Input
              label="Password"
              type="password"
              required
              hint="Minimum 10 chars, uppercase, number, and special character"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input
              label="Confirm Password"
              type="password"
              required
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            />

            <Button type="submit" variant="primary" className="w-full" loading={submitting}>
              Create Account
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-200 mt-5">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-cyan-300 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
