import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import { api, onAdminSessionExpired, setAdminCsrfToken } from '../src/services/api.js';
import { getAdminDestination } from '../src/services/adminNavigation.js';
import { getTickets, getTicketSummary, getTicketDetails, getSuggestedReply, updateTicketStatus } from '../src/services/ticketService.js';
import { hasDraftEdits, makeDraft, ticketError } from '../src/utils/ticketUtils.js';

function adapter(context, handler) {
  const original = api.defaults.adapter;
  api.defaults.adapter = handler;
  context.after(() => { api.defaults.adapter = original; setAdminCsrfToken(undefined); });
}

test('all ticket reads use admin credentials and updates include CSRF', async (context) => {
  const calls = [];
  adapter(context, async (config) => {
    calls.push(config);
    return { data: { saved: true } };
  });
  setAdminCsrfToken('test-only-csrf');
  const query = { page: 2, page_size: 20, status: 'open', channel: 'email', q: 'tracking', sort_order: 'asc' };
  await getTickets(query);
  await getTicketSummary();
  await getTicketDetails('T501');
  await getSuggestedReply('T501');
  await updateTicketStatus('T501', 'closed');
  assert.deepEqual(calls.map((call) => call.url), [
    '/admin/tickets', '/admin/tickets/summary', '/admin/tickets/T501', '/admin/tickets/T501/suggested-reply', '/admin/tickets/T501/status',
  ]);
  assert.ok(calls.every((call) => call.withCredentials));
  assert.deepEqual(calls[0].params, query);
  assert.equal(calls[3].headers.get('X-CSRF-Token'), undefined);
  assert.equal(calls[4].method, 'patch');
  assert.equal(calls[4].headers.get('X-CSRF-Token'), 'test-only-csrf');
  assert.deepEqual(JSON.parse(calls[4].data), { status: 'closed' });
  assert.equal(getAdminDestination('/admin/tickets'), '/admin/tickets');
});

test('aborted ticket selection cannot resolve as an earlier ticket', async (context) => {
  let release;
  adapter(context, (config) => config.url.endsWith('T501') ? new Promise((resolve) => { release = resolve; })
    : Promise.resolve({ data: { ticket_id: 'T502' } }));
  const controller = new AbortController();
  const original = getTicketDetails('T501', { signal: controller.signal });
  await new Promise((resolve) => setImmediate(resolve));
  controller.abort();
  assert.deepEqual(await getTicketDetails('T502'), { ticket_id: 'T502' });
  release({ data: { ticket_id: 'T501' } });
  await assert.rejects(original, { code: 'ERR_CANCELED' });
});

test('edits include the optional subject and reset to the unchanged template', () => {
  const template = { suggested_reply: 'Original suggested reply', suggested_subject: 'Original subject' };
  const draft = makeDraft(template);
  assert.equal(hasDraftEdits(template, draft), false);
  assert.equal(hasDraftEdits(template, { ...draft, text: 'Edited reply' }), true);
  assert.equal(hasDraftEdits(template, { ...draft, subject: 'Edited subject' }), true);
  assert.equal(hasDraftEdits(template, makeDraft(template)), false);
});

test('failed changes never automatically retry and expired admin sessions are handled', async (context) => {
  let requests = 0;
  let expired = 0;
  context.after(onAdminSessionExpired(() => { expired += 1; }));
  adapter(context, async (config) => {
    requests += 1;
    const status = config.method === 'patch' ? 503 : 401;
    throw new axios.AxiosError('Internal details', 'ERR_BAD_REQUEST', config, null, { status, data: {} });
  });
  await assert.rejects(updateTicketStatus('T501', 'open'), (error) => /temporarily unavailable/.test(ticketError(error)));
  await assert.rejects(getTicketSummary(), { status: 401 });
  assert.equal(requests, 2);
  assert.equal(expired, 1);
});
