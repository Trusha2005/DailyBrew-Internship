import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkExperiment, compareResults, experimentExport, experimentStatus, filterExperiments,
  runSelectedModes, summarizeExperiments,
} from '../src/utils/playgroundUtils.js';
import { ApiError } from '../src/services/api.js';

const success = {
  mode: 'baseline', question: 'An arbitrary question?', response_status: 'api_success', answer: '<b>Saved text</b>',
  api_called: true, input_tokens: 200, output_tokens: 100, total_tokens: 300, latency_s: 2,
  estimated_cost: .02, estimated_cost_currency: 'USD', pricing_basis: 'verified-test-basis',
  intents: ['brewing', 'storage'], retrieved_kb_ids: ['kb-001', 'kb-002'],
};
const strict = { ...success, mode: 'strict', input_tokens: 100, total_tokens: 200, estimated_cost: .01, latency_s: 3 };

test('one sequential request per selected mode, with the same question and independently recorded failures', async () => {
  const question = 'An arbitrary question?';
  const calls = [];
  const output = [];
  await runSelectedModes({
    question, modes: ['baseline', 'strict'], signal: new AbortController().signal,
    request: async (text, mode) => {
      calls.push([text, mode]);
      if (mode === 'strict') throw new ApiError('Fixture rate limit', 429, { response_status: 'api_failure', api_called: true, total_tokens: null, error_code: 'rate_limit' });
      return success;
    },
    started: () => {}, completed: (result) => output.push(result),
  });
  assert.deepEqual(calls, [[question, 'baseline'], [question, 'strict']]);
  assert.equal(output[0].answer, '<b>Saved text</b>');
  assert.deepEqual(output[0].intents, ['brewing', 'storage']);
  assert.equal(output[1].total_tokens, null);
  assert.equal(output[1].response_status, 'api_failure');
  assert.match(output[1].notice, /rate limit/);
  assert.equal(experimentStatus({ finished: true, modes: ['baseline', 'strict'], results: output }), 'Partial results');
});

test('aborting a comparison never starts the remaining requests', async () => {
  const controller = new AbortController();
  const calls = [], results = [];
  await runSelectedModes({
    question: 'A question', modes: ['baseline', 'strict', 'hybrid'], signal: controller.signal,
    request: async (_, mode) => { calls.push(mode); controller.abort(); throw new Error('private'); },
    started: () => {}, completed: (result) => results.push(result),
  });
  assert.deepEqual(calls, ['baseline']);
  assert.equal(results[0].response_status, 'interrupted');
  assert.ok(!results[0].notice.includes('private'));
});

test('a rejected session stops subsequent modes before any additional requests', async () => {
  const calls = [];
  await runSelectedModes({
    question: 'A question', modes: ['baseline', 'strict'], signal: new AbortController().signal,
    request: async (_, mode) => { calls.push(mode); throw new ApiError('Sign in required', 401); },
    started: () => {}, completed: () => {},
  });
  assert.deepEqual(calls, ['baseline']);
});

test('measurements handle negative changes, zero baselines and different pricing', () => {
  assert.equal(compareResults(success, strict).input, 50);
  assert.equal(compareResults(success, strict).cost, 50);
  assert.equal(compareResults(success, strict).latency, -50);
  assert.equal(compareResults({ ...success, input_tokens: 0 }, strict).input, null);
  assert.equal(compareResults(success, { ...strict, pricing_basis: 'other' }).cost, null);
  assert.equal(compareResults(success, { ...strict, estimated_cost_currency: 'INR' }).cost, null);
  assert.equal(compareResults(success, { ...strict, response_status: 'api_failure' }), null);
});

test('analytics counts each comparison once, with separate mode attempts and honest missing usage', () => {
  const local = { mode: 'strict', api_called: false, response_status: 'local', input_tokens: 0, output_tokens: 0,
    estimated_cost: 0, estimated_cost_currency: 'USD', latency_s: .02 };
  const fail = { mode: 'hybrid', api_called: true, response_status: 'api_failure', latency_s: .1 };
  const groups = [{ id: 'EXP-001', kind: 'compare', finished: true, question: 'A drink', modes: ['baseline', 'hybrid'], results: [success, fail] },
    { id: 'EXP-002', kind: 'single', finished: true, question: 'A local response', modes: ['strict'], results: [local] }];
  const stats = summarizeExperiments(groups);
  assert.equal(stats.experiments, 2);
  assert.equal(stats.modeRuns, 3);
  assert.equal(stats.apiRequests, 2);
  assert.deepEqual(stats.input, { value: 200, count: 2 });
  assert.deepEqual(stats.cost, { value: .02, count: 2 });
  assert.equal(stats.failures, 1);
  assert.equal(stats.latency.count, 3);
  assert.deepEqual(filterExperiments(groups, { search: 'a DRINK', mode: 'hybrid', status: 'Partial results' }), [groups[0]]);
});

test('validation and exports reject common secrets, preserve unknowns and escape formulas', () => {
  assert.ok(checkExperiment('   ', ['strict'], 'single'));
  assert.ok(checkExperiment('X'.repeat(2001), ['strict'], 'single'));
  assert.ok(checkExperiment('A question', ['strict'], 'compare'));
  assert.ok(checkExperiment('JWT_SECRET_KEY=sample-secret', ['strict'], 'single'));
  assert.equal(checkExperiment('Can I make this with ice?', ['strict'], 'single'), '');
  const history = [{ id: 'EXP-001', kind: 'single', finished: true, question: '=TEST', modes: ['strict'], results: [
    { mode: 'strict', response_status: 'api_failure', answer: 'GROQ_API_KEY=sample-secret', system_prompt: 'private fixture' },
  ] }];
  const json = JSON.parse(experimentExport(history, 'json').text)[0];
  assert.equal(json.total_tokens, null);
  assert.equal(json.answer, 'GROQ_API_KEY=[redacted]');
  assert.equal(json.system_prompt, undefined);
  const csv = experimentExport(history, 'csv').text;
  assert.match(csv, /"'=TEST"/);
  assert.match(csv, /manual_playground_experiments/);
});
