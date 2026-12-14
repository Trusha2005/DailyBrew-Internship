import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import { api, onAdminSessionExpired } from '../src/services/api.js';
import { getAdminDestination } from '../src/services/adminNavigation.js';
import { getCustomerOrders, getOrderDetails, getOrders, getOrderSummary, searchOrders } from '../src/services/orderService.js';
import { buildOrderCsv, formatOrderDate, formatRupees, orderError, orderJourney, validateSearch } from '../src/utils/orderUtils.js';

function adapter(context, handle) {
  const original = api.defaults.adapter;
  api.defaults.adapter = handle;
  context.after(() => { api.defaults.adapter = original; });
}

test('order reads use the admin session, preserve identifiers, and pass filters and sorting to the server', async (context) => {
  const requests = [];
  const summary = { total_orders: 900, total_customers: 275, average_order_value: 491.23 };
  adapter(context, async (config) => {
    requests.push(config);
    return { data: config.url.endsWith('/summary') ? summary : { items: [] } };
  });
  assert.deepEqual(await getOrderSummary(), summary);
  const page = { page: 3, page_size: 10, status: 'packed', sort_by: 'total', sort_order: 'asc' };
  await getOrders(page);
  for (const [query, type] of [[' 0000000001 ', 'phone'], ['db-001', 'order_id'], ['TEST-AWB', 'awb']]) {
    await searchOrders(query, type);
    assert.deepEqual(requests.at(-1).params, { q: query.trim(), search_type: type });
  }
  await getOrderDetails('db-001');
  await getCustomerOrders('0000000001');
  assert.equal(requests[0].url, '/admin/orders/summary');
  assert.deepEqual(requests[1].params, page);
  assert.deepEqual(requests.slice(-2).map(({ url }) => url), ['/admin/orders/db-001', '/admin/customers/0000000001/orders']);
  assert.ok(requests.every(({ method, withCredentials }) => method === 'get' && withCredentials));
  assert.equal(getAdminDestination('/admin/orders'), '/admin/orders');
});

test('friendly search errors and session expiry are handled with a single request each', async (context) => {
  let status = 404;
  let expired = 0;
  let requests = 0;
  context.after(onAdminSessionExpired(() => { expired += 1; }));
  adapter(context, async (config) => {
    requests += 1;
    throw new axios.AxiosError('private fixture detail', 'ERR_BAD_REQUEST', config, null, { status, data: {} });
  });
  for (const code of [404, 409, 503, 401]) {
    status = code;
    const expected = { 404: /No match/, 409: /more than one/, 503: /temporarily unavailable/, 401: /session has expired/ }[code];
    await assert.rejects(searchOrders('test-id', 'auto'), (error) => {
      assert.match(orderError(error, 'No match'), expected);
      return true;
    });
  }
  assert.equal(expired, 1);
  assert.equal(requests, 4);
  assert.match(validateSearch('', 'auto'), /Enter a phone/);
  assert.match(validateSearch('123', 'phone'), /10-digit/);
  assert.equal(validateSearch('0000000001', 'phone'), '');
});

test('superseded order reads can be canceled and cannot return a stale response', async (context) => {
  let release;
  adapter(context, (config) => config.params?.q === 'old'
    ? new Promise((resolve) => { release = resolve; })
    : Promise.resolve({ data: { search_query: 'new' } }));
  const controller = new AbortController();
  const earlier = searchOrders('old', 'auto', { signal: controller.signal });
  await new Promise((resolve) => setImmediate(resolve));
  controller.abort();
  assert.deepEqual(await searchOrders('new', 'auto'), { search_query: 'new' });
  release({ data: { search_query: 'old' } });
  await assert.rejects(earlier, { code: 'ERR_CANCELED' });
});

test('money and timelines represent actual rupees and unknown dates', () => {
  assert.equal(formatRupees(864961), '₹8,64,961');
  assert.equal(formatRupees(null), 'Not available');
  assert.match(formatOrderDate('2026-11-20T10:12:00'), /10:12/);
  const base = { created_at: '2026-11-20T10:12:00', shipped_at: null, delivered_at: null };
  assert.deepEqual(orderJourney({ ...base, status: 'packed' }).map(({ title }) => title), ['Order created', 'Packed']);
  assert.equal(orderJourney({ ...base, status: 'shipped' }).at(-1).detail, 'Shipment date unavailable.');
  assert.equal(orderJourney({ ...base, status: 'returned' }).at(-1).title, 'Returned');
  assert.equal(orderJourney({ ...base, status: 'returned' }).some(({ title }) => title === 'Delivered'), false);
});

test('CSV exports only the supplied records and escapes quotes, lines, and spreadsheet formulas', () => {
  const text = buildOrderCsv([{
    order_id: 'DB001', customer_phone: '0000000001', customer_name: 'ignored',
    items: 'Beans, "dark"\nGround', total: 399, token: 'must not be exported',
  }], '=test');
  assert.match(text, /"Customer Name","Phone Number"/);
  assert.match(text, /"'=test","0000000001"/);
  assert.match(text, /"Beans, ""dark""\nGround","399"/);
  assert.doesNotMatch(text, /ignored|must not be exported/);
});
