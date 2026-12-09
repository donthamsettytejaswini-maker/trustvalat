import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

let csrfTokenInMemory = '';

export function setCsrfToken(token) {
  csrfTokenInMemory = token || '';
}

export function getCsrfToken() {
  return csrfTokenInMemory;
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
    const deviceFp = typeof window !== 'undefined' && window.sessionStorage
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

export default api;
