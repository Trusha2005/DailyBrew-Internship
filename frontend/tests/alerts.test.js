import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import { api, onAdminSessionExpired } from '../src/services/api.js';
import { getAdminDestination } from '../src/services/adminNavigation.js';
import { getAlertSummary, getDelayedShipments, getFlaggedCustomers, getUnknownShipmentDates } from '../src/services/alertService.js';
import { alertError, alertPageParams, formatShipmentAge } from '../src/utils/alertUtils.js';

function adapter(context, handle) {
  const previous = api.defaults.adapter;
  api.defaults.adapter = handle;
  context.after(() => { api.defaults.adapter = previous; });
}

test('all alert reads use admin credentials and pagination uses the summary reference', async (context) => {
  const calls = [];
  adapter(context, async (config) => {
    calls.push(config);
    return { data: { items: [] } };
  });
  const summary = { reference_mode: 'current', reference_at: '2026-12-14T12:00:00+05:30' };
  await getAlertSummary({ mode: 'current' });
  await getDelayedShipments(alertPageParams(summary, 'delayed', { page: 2, q: 'DB1', priority: 'high' }));
  await getFlaggedCustomers(alertPageParams(summary, 'customers', { page: 1 }));
  await getUnknownShipmentDates(alertPageParams(summary, 'unknown', { page: 1, priority: 'high' }));
  assert.deepEqual(calls.map(({ url }) => url), [
    '/admin/alerts/summary', '/admin/alerts/delayed-shipments', '/admin/alerts/flagged-customers', '/admin/alerts/unknown-shipment-dates',
  ]);
  assert.ok(calls.every(({ method, withCredentials }) => method === 'get' && withCredentials));
  assert.deepEqual(calls[1].params, {
    mode: 'current', reference_at: summary.reference_at, page: 2, page_size: 20, q: 'DB1', priority: 'high', sort_order: 'asc',
  });
  assert.equal(calls[2].params.sort_order, 'desc');
  assert.equal(calls[3].params.priority, undefined);
  assert.equal(alertPageParams({ reference_mode: 'demo' }, 'unknown', { page: 1 }).reference_at, undefined);
  assert.equal(getAdminDestination('/admin/alerts'), '/admin/alerts');
});

test('elapsed ages keep the seven-day boundary clear', () => {
  assert.equal(formatShipmentAge(604801), '7d 1s');
  assert.equal(formatShipmentAge(604800.5), '7d + <1s');
  assert.equal(formatShipmentAge(0.5), '<1s');
  assert.equal(formatShipmentAge(608401), '7d 1h');
  assert.equal(formatShipmentAge(null), 'Unavailable');
});

test('superseded reads can be aborted and expired sessions clear protected state', async (context) => {
  let release;
  let expired = 0;
  context.after(onAdminSessionExpired(() => { expired += 1; }));
  adapter(context, (config) => config.params?.q === 'earlier'
    ? new Promise((resolve) => { release = resolve; })
    : Promise.reject(new axios.AxiosError('private backend detail', 'ERR_BAD_REQUEST', config, null, { status: 401, data: {} })));
  const controller = new AbortController();
  const pending = getDelayedShipments({ q: 'earlier' }, { signal: controller.signal });
  await new Promise((resolve) => setImmediate(resolve));
  controller.abort();
  release({ data: { items: [] } });
  await assert.rejects(pending, { code: 'ERR_CANCELED' });
  await assert.rejects(getFlaggedCustomers({}), (error) => /expired/.test(alertError(error)));
  assert.equal(expired, 1);
});
