import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 text-slate-100">
          <div className="max-w-md w-full rounded-2xl border border-sky-400/25 bg-navy-950/90 backdrop-blur-md p-6 space-y-4 shadow-modal">
            <h1 className="text-lg font-bold text-white">ValidShield UI Recovery</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              The interface encountered a runtime error: <span className="font-mono text-rose-300">{this.state.message}</span>
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute, roleHomePath } from './routes/ProtectedRoute';
import { PortalLayout } from './layouts/PortalLayout';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { MfaVerifyPage } from './pages/public/MfaVerifyPage';

// Dashboards
import { SuperAdminDashboard } from './pages/dashboards/SuperAdminDashboard';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { UserDashboard } from './pages/dashboards/UserDashboard';

// Core Portal Modules
import { DocumentsPage } from './pages/documents/DocumentsPage';
import { UserManagementPage } from './pages/users/UserManagementPage';
import { AuditLogsPage } from './pages/audit/AuditLogsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { SecurityCenterPage } from './pages/enterprise/SecurityCenterPage';
import { SigningPage } from './pages/enterprise/SigningPage';
import { OrganizationPage } from './pages/enterprise/OrganizationPage';
import { ApprovalsPage } from './pages/enterprise/ApprovalsPage';
import { BackupsPage } from './pages/enterprise/BackupsPage';
import { SearchPage } from './pages/enterprise/SearchPage';
import { DocumentRequestsPage } from './pages/enterprise/DocumentRequestsPage';
import { MyActivityPage } from './pages/enterprise/MyActivityPage';

function WithPortal({ roles, children }) {
  return (
    <ProtectedRoute allowedRoles={roles}>
      <PortalLayout>{children}</PortalLayout>
    </ProtectedRoute>
  );
}

function SmartRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (!user) return <LandingPage />;
  if (!isAuthenticated) return <Navigate to="/mfa-verify" replace />;
  return <Navigate to={roleHomePath(user.role)} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<SmartRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/mfa-verify" element={<MfaVerifyPage />} />

      {/* Role-Specific Dashboards */}
      <Route
        path="/super-admin"
        element={
          <WithPortal roles={['SUPER_ADMIN']}>
            <SuperAdminDashboard />
          </WithPortal>
        }
      />
      <Route
        path="/admin"
        element={
          <WithPortal roles={['ADMIN']}>
            <AdminDashboard />
          </WithPortal>
        }
      />
      <Route
        path="/dashboard"
        element={
          <WithPortal roles={['USER']}>
            <UserDashboard />
          </WithPortal>
        }
      />

      {/* Shared Enterprise Modules (Role-Gated) */}
      <Route
        path="/documents"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <DocumentsPage />
          </WithPortal>
        }
      />
      <Route
        path="/document-requests"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <DocumentRequestsPage />
          </WithPortal>
        }
      />
      <Route
        path="/my-activity"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <MyActivityPage />
          </WithPortal>
        }
      />
      <Route
        path="/users"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN']}>
            <UserManagementPage />
          </WithPortal>
        }
      />
      <Route
        path="/audit-logs"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN']}>
            <AuditLogsPage />
          </WithPortal>
        }
      />
      <Route
        path="/settings"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <SettingsPage />
          </WithPortal>
        }
      />
      <Route
        path="/security"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <SecurityCenterPage />
          </WithPortal>
        }
      />
      <Route
        path="/signing"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <SigningPage />
          </WithPortal>
        }
      />
      <Route
        path="/organization"
        element={
          <WithPortal roles={['SUPER_ADMIN']}>
            <OrganizationPage />
          </WithPortal>
        }
      />
      <Route
        path="/approvals"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN']}>
            <ApprovalsPage />
          </WithPortal>
        }
      />
      <Route
        path="/backups"
        element={
          <WithPortal roles={['SUPER_ADMIN']}>
            <BackupsPage />
          </WithPortal>
        }
      />
      <Route
        path="/search"
        element={
          <WithPortal roles={['SUPER_ADMIN', 'ADMIN', 'USER']}>
            <SearchPage />
          </WithPortal>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
