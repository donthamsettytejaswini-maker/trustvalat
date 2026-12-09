import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

let csrfTokenInMemory = '';

export function setCsrfToken(token) {
  csrfTokenInMemory = token || '';
}

export function getCsrfToken() {
  return csrfTokenInMemory;
}

export function extractErrorMessage(err, fallback = 'Request failed') {
  const raw = err?.response?.data?.error ?? err?.response?.data?.message ?? err?.message;
  if (!raw) return fallback;
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'object') {
    return String(raw.message || raw.error || raw.code || fallback);
  }
  return String(raw);
}

const api = axios.create({
  baseURL,
  timeout: 12000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (csrfTokenInMemory) {
    config.headers['X-CSRF-Token'] = csrfTokenInMemory;
  }
  try {
    const deviceFp =
      typeof window !== 'undefined' && window.sessionStorage
        ? window.sessionStorage.getItem('vs_device_fp')
        : null;
    if (deviceFp) {
      config.headers['X-Device-Fingerprint'] = deviceFp;
    }
  } catch {
    // Ignore storage access errors when browser privacy settings block sessionStorage
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.data && typeof error.response.data === 'object') {
      const rawErr = error.response.data.error;
      if (rawErr && typeof rawErr === 'object') {
        error.response.data.error =
          rawErr.message || rawErr.code || 'API endpoint error';
      }
      if (
        error.response.status === 404 &&
        (!error.response.data.error ||
          error.response.data.error === 'NOT_FOUND' ||
          String(error.response.data.error).includes('could not be found'))
      ) {
        error.response.data.error =
          'Backend API unavailable (404). Set Vercel Root Directory to "." and configure MONGODB_URI.';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
