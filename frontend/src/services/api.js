import axios from 'axios';
import { getResponseMetadata } from './chatMetadata.js';

const defaultUrl = 'http://127.0.0.1:8000/api';
let csrfToken;
let sessionExpired;

export function setAdminCsrfToken(token) {
  csrfToken = token;
}

export function onAdminSessionExpired(callback) {
  sessionExpired = callback;
  return () => {
    if (sessionExpired === callback) sessionExpired = undefined;
  };
}

export const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL?.trim() || defaultUrl,
  timeout: 35_000,
  headers: { Accept: 'application/json' },
});

const statusMessages = {
  400: 'Check the request and try again.',
  401: 'This request is not authorized.',
  403: 'Access to this request was denied.',
  413: 'This request is too large. Shorten it and try again.',
  404: 'This information is not available yet.',
  422: 'Check the information you entered and try again.',
  429: 'Brew Buddy is receiving too many requests. Wait a moment and try again.',
  502: 'The response service could not complete the request.',
  503: 'The service is temporarily unavailable. Try again in a moment.',
};

export class ApiError extends Error {
  constructor(message, status = null, metadata = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.metadata = metadata;
  }
}

api.interceptors.request.use((config) => {
  if (config.adminSession) {
    config.withCredentials = true;
    if (['post', 'put', 'patch', 'delete'].includes(config.method) && csrfToken) {
      config.headers.set('X-CSRF-Token', csrfToken);
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const status = error.response?.status ?? null;
    if (status === 401 && error.config?.adminSession) sessionExpired?.();
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return Promise.reject(new ApiError('The request timed out. Try again in a moment.', status));
    }
    if (!error.response) {
      return Promise.reject(new ApiError('Could not reach the Daily Brew backend. Check that it is running.'));
    }
    // Send fixed, user-friendly text to the UI instead of raw provider errors.
    return Promise.reject(new ApiError(
      statusMessages[status] ?? 'Something went wrong. Try again in a moment.',
      status,
      getResponseMetadata(error.response.data),
    ));
  },
);

export async function getHealth({ signal } = {}) {
  const response = await api.get('/health', { signal, timeout: 5_000 });
  return response.data;
}
