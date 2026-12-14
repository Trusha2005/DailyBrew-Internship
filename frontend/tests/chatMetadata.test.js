import assert from 'node:assert/strict';
import test from 'node:test';
import { getResponseMetadata } from '../src/services/chatMetadata.js';

test('retains actual chat measurements separately from display text', () => {
  const metadata = getResponseMetadata({
    question: 'A question', answer: 'An answer', input_tokens: 600, output_tokens: 40,
    total_tokens: 640, latency_s: 0.71, estimated_cost: 0.0001164, estimated_cost_currency: 'USD',
    intents: ['brewing'], retrieved_kb_ids: ['kb-002'], retrieved_count: 1,
    api_called: true, response_source: 'groq', response_status: 'api_success',
  });
  assert.equal(metadata.total_tokens, 640);
  assert.equal(metadata.latency_s, 0.71);
  assert.equal(metadata.estimated_cost, 0.0001164);
  assert.deepEqual(metadata.intents, ['brewing']);
  assert.deepEqual(metadata.retrieved_kb_ids, ['kb-002']);
  assert.ok(!Object.hasOwn(metadata, 'answer') && !Object.hasOwn(metadata, 'question'));
});

test('preserves missing failed usage and known zero local usage', () => {
  const failure = getResponseMetadata({ response_status: 'api_failure', api_called: true, input_tokens: null });
  assert.equal(failure.input_tokens, null);
  assert.equal(failure.total_tokens, null);
  assert.equal(failure.api_called, true);
  const local = getResponseMetadata({ response_status: 'local', api_called: false, input_tokens: 0, output_tokens: 0 });
  assert.equal(local.input_tokens, 0);
  assert.equal(local.output_tokens, 0);
  assert.equal(local.api_called, false);
  assert.equal(getResponseMetadata({ detail: 'No measurable response' }), null);
});
