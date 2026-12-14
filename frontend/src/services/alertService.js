import { api } from './api.js';

async function read(path, params, { signal } = {}) {
  const { data } = await api.get('/admin/alerts/' + path, { adminSession: true, params, signal });
  return data;
}

export const getAlertSummary = (params, options) => read('summary', params, options);
export const getDelayedShipments = (params, options) => read('delayed-shipments', params, options);
export const getFlaggedCustomers = (params, options) => read('flagged-customers', params, options);
export const getUnknownShipmentDates = (params, options) => read('unknown-shipment-dates', params, options);
