import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export function roleHomePath(role) {
  if (role === 'SUPER_ADMIN') return '/super-admin';
  if (role === 'ADMIN') return '/admin';
  return '/dashboard';
}

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, mfaPending, session } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl px-8 py-6 shadow-modal">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (mfaPending || (user.mfaEnabled && session && !session.mfaVerified)) {
    return <Navigate to="/mfa-verify" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }

  return children;
}
