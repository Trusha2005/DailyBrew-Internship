import { api, setAdminCsrfToken } from './api.js';

function readSession(response) {
  setAdminCsrfToken(response.headers.get('x-csrf-token'));
  const { email, role } = response.data.user;
  return { email, role };
}

export async function signIn(email, password) {
  return readSession(await api.post('/auth/login', { email, password }, { withCredentials: true }));
}

export async function getAdminSession({ signal } = {}) {
  const response = await api.get('/auth/me', { withCredentials: true, signal });
  return readSession(response);
}

export async function signOut() {
  await api.post('/auth/logout', null, { adminSession: true });
  setAdminCsrfToken(undefined);
}
