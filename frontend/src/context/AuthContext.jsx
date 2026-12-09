import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setCsrfToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [session, setSession] = useState(null);
  const [mfaDevices, setMfaDevices] = useState([]);
  const [mfaPending, setMfaPending] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      if (!data || typeof data !== 'object' || !('user' in data)) {
        throw new Error('Unexpected non-JSON API response');
      }
      setUser(data.user);
      setOrganization(data.organization);
      setSession(data.session);
      setMfaDevices(data.mfaDevices || []);
      if (data.csrfToken) setCsrfToken(data.csrfToken);

      if (data.user?.mfaEnabled && data.session && !data.session.mfaVerified) {
        setMfaPending({ methods: data.mfaDevices || [], preferredMethod: data.user.preferredMfaMethod });
      } else {
        setMfaPending(null);
      }
      return data;
    } catch {
      setUser(null);
      setOrganization(null);
      setSession(null);
      setMfaDevices([]);
      setMfaPending(null);
      setCsrfToken('');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async ({ email, password, rememberMe }) => {
    let deviceFingerprint;
    try {
      deviceFingerprint = window.sessionStorage?.getItem('vs_device_fp') || undefined;
    } catch {
      deviceFingerprint = undefined;
    }
    const { data } = await api.post('/auth/login', {
      email,
      password,
      rememberMe,
      deviceFingerprint,
    });
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    setUser(data.user);
    setOrganization(data.organization);

    if (data.mfaRequired) {
      setMfaPending({
        methods: data.mfaMethods || [],
        preferredMethod: data.preferredMfaMethod,
      });
    } else {
      setMfaPending(null);
      await refreshMe();
    }
    return data;
  };

  const signup = async (payload) => {
    const { data } = await api.post('/auth/signup', payload);
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    setUser(data.user);
    setOrganization(data.organization);
    setMfaPending(null);
    await refreshMe();
    return data;
  };

  const verifyMfa = async (payload) => {
    const { data } = await api.post('/auth/mfa/verify', payload);
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    setMfaPending(null);
    await refreshMe();
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setOrganization(null);
      setSession(null);
      setMfaDevices([]);
      setMfaPending(null);
      setCsrfToken('');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        session,
        mfaDevices,
        mfaPending,
        loading,
        isAuthenticated: Boolean(user && (!mfaPending || session?.mfaVerified)),
        refreshMe,
        login,
        signup,
        verifyMfa,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
