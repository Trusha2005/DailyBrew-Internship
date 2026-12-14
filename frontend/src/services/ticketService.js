import { api } from './api.js';

const root = '/admin/tickets';
const ticketPath = (id) => root + '/' + encodeURIComponent(id);

export async function getTickets(params, { signal } = {}) {
  const response = await api.get(root, { adminSession: true, params, signal });
  return response.data;
}

export async function getTicketSummary({ signal } = {}) {
  const response = await api.get(root + '/summary', { adminSession: true, signal });
  return response.data;
}

export async function getTicketDetails(ticketId, { signal } = {}) {
  const response = await api.get(ticketPath(ticketId), { adminSession: true, signal });
  return response.data;
}

export async function getSuggestedReply(ticketId, { signal } = {}) {
  const response = await api.get(ticketPath(ticketId) + '/suggested-reply', { adminSession: true, signal });
  return response.data;
}

export async function updateTicketStatus(ticketId, status, { signal } = {}) {
  const response = await api.patch(ticketPath(ticketId) + '/status', { status }, { adminSession: true, signal });
  return response.data;
}
