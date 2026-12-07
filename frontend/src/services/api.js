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
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (csrfTokenInMemory) {
    config.headers['X-CSRF-Token'] = csrfTokenInMemory;
  }
  const deviceFp = sessionStorage.getItem('vs_device_fp');
  if (deviceFp) {
    config.headers['X-Device-Fingerprint'] = deviceFp;
  }
  return config;
});

export default api;
