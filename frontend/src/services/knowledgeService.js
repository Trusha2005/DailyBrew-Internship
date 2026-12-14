import { api } from './api.js';

export async function getKnowledgeEntries({ search, topic, signal } = {}) {
  const response = await api.get('/knowledge', {
    params: { search: search?.trim() || undefined, topic: topic?.trim() || undefined },
    adminSession: true,
    signal,
  });
  return response.data;
}

export async function getKnowledgeHealth({ signal } = {}) {
  const response = await api.get('/admin/knowledge/health', { adminSession: true, signal });
  return response.data;
}

export async function analyzeRetrieval(question, { signal } = {}) {
  const response = await api.post('/admin/knowledge/retrieve', { question }, { adminSession: true, signal });
  return response.data;
}
