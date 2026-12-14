import { api } from './api.js';

// The API's pending and partial states, review flags and null metrics are kept as returned.
export async function getEvaluationSummary({ signal } = {}) {
  const response = await api.get('/analytics/summary', { signal, adminSession: true });
  return response.data;
}

export async function getEvaluationResults({ signal } = {}) {
  const response = await api.get('/analytics/results', { signal, adminSession: true });
  return response.data;
}

export async function getHybridEvaluation({ signal } = {}) {
  const response = await api.get('/analytics/hybrid', { signal, adminSession: true });
  return response.data;
}
