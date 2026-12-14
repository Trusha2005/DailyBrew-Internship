import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import { ApiError, api, getHealth } from '../src/services/api.js';
import { getChatModes, sendCustomerQuestion, sendQuestion } from '../src/services/chatService.js';
import { getEvaluationResults, getEvaluationSummary, getHybridEvaluation } from '../src/services/analyticsService.js';
import { getKnowledgeEntries } from '../src/services/knowledgeService.js';

function mockAdapter(context, adapter) {
  const original = api.defaults.adapter;
  api.defaults.adapter = adapter;
  context.after(() => { api.defaults.adapter = original; });
}

test('health is a short, cancellable GET', async (context) => {
  const controller = new AbortController();
  mockAdapter(context, async (config) => {
    assert.equal(config.method, 'get');
    assert.equal(config.url, '/health');
    assert.equal(config.baseURL, 'http://127.0.0.1:8000/api');
    assert.equal(config.timeout, 5_000);
    assert.equal(config.signal, controller.signal);
    return { data: { status: 'ok', service: 'brew-buddy' } };
  });
  assert.equal((await getHealth({ signal: controller.signal })).status, 'ok');
});

test('chat uses the backend JSON contract and strict mode by default', async (context) => {
  const requests = [];
  mockAdapter(context, async (config) => {
    requests.push([config.method, config.url, config.data ? JSON.parse(config.data) : null]);
    return { data: config.url === '/modes' ? { default_mode: 'strict', modes: [] } : { answer: 'Mock reply' } };
  });
  assert.equal((await sendQuestion('How should I serve it?')).answer, 'Mock reply');
  await sendQuestion('What is a flat white?', 'hybrid');
  await sendQuestion('How should I serve it?', 'baseline');
  assert.equal((await getChatModes()).default_mode, 'strict');
  assert.deepEqual(requests, [
    ['post', '/admin/chat', { question: 'How should I serve it?', mode: 'strict' }],
    ['post', '/admin/chat', { question: 'What is a flat white?', mode: 'hybrid' }],
    ['post', '/admin/chat', { question: 'How should I serve it?', mode: 'baseline' }],
    ['get', '/modes', null],
  ]);
});

test('a failed chat POST is not retried and provider error content stays hidden', async (context) => {
  let attempts = 0;
  mockAdapter(context, async (config) => {
    attempts += 1;
    throw new axios.AxiosError('private fixture detail', 'ERR_BAD_REQUEST', config, null, {
      status: 429,
      data: { answer: 'private fixture detail' },
    });
  });
  await assert.rejects(sendQuestion('How much caffeine?'), (error) => (
    error instanceof ApiError && error.status === 429 && /too many requests/i.test(error.message)
    && !error.message.includes('private fixture detail')
  ));
  assert.equal(attempts, 1);
});

test('public chat sends only a question to the customer endpoint', async (context) => {
  mockAdapter(context, async (config) => {
    assert.equal(config.method, 'post');
    assert.equal(config.url, '/customer/chat');
    assert.deepEqual(JSON.parse(config.data), { question: 'How do I brew this?' });
    return { data: { answer: 'Mock customer reply' } };
  });
  assert.deepEqual(await sendCustomerQuestion('How do I brew this?'), { answer: 'Mock customer reply' });
});

test('connection errors, timeouts, and canceled requests stay distinct', async (context) => {
  let code = 'ERR_NETWORK';
  mockAdapter(context, async (config) => {
    if (code === 'ERR_CANCELED') throw new axios.CanceledError('canceled', config);
    throw new axios.AxiosError('fixture details', code, config);
  });
  await assert.rejects(getHealth(), /could not reach the Daily Brew backend/i);
  code = 'ECONNABORTED';
  await assert.rejects(getHealth(), /timed out/i);
  code = 'ERR_CANCELED';
  await assert.rejects(getHealth(), (error) => axios.isCancel(error));
});

test('analytics preserves pending review and missing metrics and uses only GET', async (context) => {
  const paths = [];
  const payload = { status: 'pending', average_latency_s: null, quality: { strict: { status: 'pending' } } };
  mockAdapter(context, async (config) => {
    assert.equal(config.method, 'get');
    paths.push(config.url);
    return { data: payload };
  });
  assert.strictEqual(await getEvaluationSummary(), payload);
  assert.strictEqual(await getEvaluationResults(), payload);
  assert.strictEqual(await getHybridEvaluation(), payload);
  assert.deepEqual(paths, ['/analytics/summary', '/analytics/results', '/analytics/hybrid']);
});

test('knowledge sends optional search and topic filters to FastAPI', async (context) => {
  const queries = [];
  mockAdapter(context, async (config) => {
    assert.equal(config.method, 'get');
    assert.equal(config.url, '/knowledge');
    queries.push(config.params);
    return { data: { count: 0, entries: [] } };
  });
  assert.deepEqual(await getKnowledgeEntries(), { count: 0, entries: [] });
  await getKnowledgeEntries({ search: ' Airtight ', topic: ' storage ' });
  assert.deepEqual(queries, [
    { search: undefined, topic: undefined },
    { search: 'Airtight', topic: 'storage' },
  ]);
});
