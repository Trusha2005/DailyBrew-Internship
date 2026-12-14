import { api } from './api.js';

async function readOrders(path, { signal, params } = {}) {
  const { data } = await api.get(path, { adminSession: true, signal, params });
  return data;
}

export function getOrderSummary(options) {
  return readOrders('/admin/orders/summary', options);
}

export function getOrders(params, { signal } = {}) {
  return readOrders('/admin/orders', { params, signal });
}

export function searchOrders(query, searchType, { signal } = {}) {
  return readOrders('/admin/orders/search', { signal, params: { q: query.trim(), search_type: searchType } });
}

export function getOrderDetails(orderId, options) {
  return readOrders('/admin/orders/' + encodeURIComponent(orderId), options);
}

export function getCustomerOrders(customerPhone, options) {
  return readOrders('/admin/customers/' + encodeURIComponent(customerPhone) + '/orders', options);
}
