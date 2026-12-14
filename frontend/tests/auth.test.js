import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import { api, onAdminSessionExpired, setAdminCsrfToken } from '../src/services/api.js';
import { getAdminSession, signIn, signOut } from '../src/services/authService.js';
import { getAdminDestination } from '../src/services/adminNavigation.js';
import { sendCustomerQuestion, sendQuestion } from '../src/services/chatService.js';

const profile = { email: 'fixture@example.test', role: 'admin' };

function useAdapter(context, adapter) {
  const original = api.defaults.adapter;
  api.defaults.adapter = adapter;
  context.after(() => {
    api.defaults.adapter = original;
    setAdminCsrfToken(undefined);
  });
}

test('login and session use cookies, and CSRF stays scoped to admin writes', async (context) => {
  const requests = [];
  useAdapter(context, async (config) => {
    requests.push(config);
    return { data: { user: profile }, headers: { 'X-CSRF-Token': 'fixture-csrf' } };
  });
  assert.deepEqual(await signIn(profile.email, '  fixture passphrase  '), profile);
  assert.deepEqual(JSON.parse(requests[0].data), { email: profile.email, password: '  fixture passphrase  ' });
  assert.deepEqual(await getAdminSession(), profile);
  await sendQuestion('Coffee question');
  await sendCustomerQuestion('Coffee question');
  await signOut();
  assert.deepEqual(requests.map(({ url, withCredentials, headers }) => [
    url, Boolean(withCredentials), headers.get('X-CSRF-Token'),
  ]), [
    ['/auth/login', true, undefined], ['/auth/me', true, undefined],
    ['/admin/chat', true, 'fixture-csrf'], ['/customer/chat', false, undefined],
    ['/auth/logout', true, 'fixture-csrf'],
  ]);
});

test('only protected HTTP 401 signals expiration, with no POST retry', async (context) => {
  let status = 401;
  let attempts = 0;
  let expired = 0;
  context.after(onAdminSessionExpired(() => { expired += 1; }));
  useAdapter(context, async (config) => {
    attempts += 1;
    throw new axios.AxiosError('private mock detail', 'ERR_BAD_REQUEST', config, null, { status, data: {} });
  });
  await assert.rejects(signIn(profile.email, 'fixture'), { status: 401 });
  await assert.rejects(sendCustomerQuestion('question'), { status: 401 });
  assert.equal(expired, 0);
  await assert.rejects(sendQuestion('question'), { status: 401 });
  assert.equal(expired, 1);
  status = 403;
  await assert.rejects(sendQuestion('question'), { status: 403 });
  assert.equal(expired, 1);
  assert.equal(attempts, 4);
});

test('post-login redirect accepts only existing internal destinations', () => {
  assert.equal(getAdminDestination('/admin/knowledge'), '/admin/knowledge');
  for (const path of ['//evil.example', 'https://evil.example', '/admin/login', '/', undefined]) {
    assert.equal(getAdminDestination(path), '/admin/performance');
  }
});
