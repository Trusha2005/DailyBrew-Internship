import { api } from './api.js';

export async function sendCustomerQuestion(question, { signal } = {}) {
  const response = await api.post('/customer/chat', { question }, { signal });
  return response.data;
}

export async function sendQuestion(question, mode = 'strict', { signal } = {}) {
  const response = await api.post('/admin/chat', { question, mode }, { signal, adminSession: true });
  return response.data;
}

export async function getChatModes({ signal } = {}) {
  const response = await api.get('/modes', { signal, adminSession: true });
  return response.data;
}
