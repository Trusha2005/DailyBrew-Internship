import assert from 'node:assert/strict';
import test from 'node:test';
import { api, setAdminCsrfToken } from '../src/services/api.js';
import { analyzeRetrieval, getKnowledgeHealth } from '../src/services/knowledgeService.js';
import { browseEntries, contextReduction, entryTopics, knowledgeExport, readKnowledge } from '../src/utils/knowledgeUtils.js';

const entries = [
  { id: 'kb-003', topic: 'storage', text: 'Keep Cold Brew in the fridge.' },
  { id: 'kb-002', topic: 'brewing', text: 'Filter cold brew after steeping.' },
  { id: 'kb-001', topic: 'storage', text: '=Stored beans' },
];

test('topic counts, ID and keyword search, category combinations and stable ordering', () => {
  assert.deepEqual(entryTopics(entries), [{ topic: 'brewing', count: 1 }, { topic: 'storage', count: 2 }]);
  assert.deepEqual(browseEntries(entries, { search: 'KB-003' }), [entries[0]]);
  assert.deepEqual(browseEntries(entries, { search: 'BREW cold', topic: 'storage' }), [entries[0]]);
  assert.deepEqual(browseEntries(entries, { search: 'fridge', topic: 'brewing' }), []);
  assert.deepEqual(browseEntries(entries, { sort: 'topic' }), [entries[1], entries[2], entries[0]]);
});

test('knowledge entry reduction handles zero, one, two and three selected entries', () => {
  assert.deepEqual([0, 1, 2, 3].map((count) => contextReduction(20, count)), [100, 95, 90, 85]);
  assert.equal(contextReduction(0, 0), null);
  assert.equal(contextReduction(2, 3), null);
  assert.equal(contextReduction(2, undefined), null);
});

test('payload validation accepts empty file and rejects malformed or duplicate records', () => {
  assert.deepEqual(readKnowledge({ count: 0, entries: [] }).entries, []);
  assert.throws(() => readKnowledge({ count: 2, entries: [entries[0], entries[0]] }));
  assert.throws(() => readKnowledge({ count: 1, entries: [{ id: 'kb-1' }] }));
});

test('knowledge exports preserve the three source fields and escape CSV formulas', () => {
  const records = entries.map((entry) => ({ ...entry, provenance: 'private metadata' }));
  assert.deepEqual(JSON.parse(knowledgeExport(records, 'json').text), entries);
  assert.match(knowledgeExport(records, 'csv').text, /"'=Stored beans"/);
  assert.doesNotMatch(knowledgeExport(records, 'csv').text, /private metadata/);
});

test('health and simulator send only protected requests and include CSRF for the simulator', async (context) => {
  const previous = api.defaults.adapter;
  context.after(() => { api.defaults.adapter = previous; setAdminCsrfToken(undefined); });
  setAdminCsrfToken('fixture');
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push([config.method, config.url, config.withCredentials, config.headers.get('X-CSRF-Token'), config.data]);
    return { data: {} };
  };
  await getKnowledgeHealth();
  await analyzeRetrieval('Cold brew kitne din?');
  assert.deepEqual(calls, [
    ['get', '/admin/knowledge/health', true, undefined, undefined],
    ['post', '/admin/knowledge/retrieve', true, 'fixture', JSON.stringify({ question: 'Cold brew kitne din?' })],
  ]);
});
