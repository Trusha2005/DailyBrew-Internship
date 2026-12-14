import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comparisonRows, comparisonSample, filterQuestions, getCurrency, groupOfficialQuestions,
  projectCost, reduction, reviewLabel, validateAnalytics, validVolume,
} from '../src/utils/analyticsUtils.js';
import { buildExport, encodeCsvCell } from '../src/utils/analyticsExport.js';
import { formatMoney, formatNumber } from '../src/utils/formatters.js';

const baseline = { average_input_tokens: 120, average_output_tokens: 30, average_total_tokens: 150, estimated_cost_per_1000_questions: 2, average_latency_s: .7 };
const strict = { average_input_tokens: 40, average_output_tokens: 35, average_total_tokens: 75, estimated_cost_per_1000_questions: 1, average_latency_s: .8 };
const fixture = {
  suite: 'official', status: 'complete', run_id: 'fixture-run', model: 'fixture-model',
  metrics: { baseline, strict: { ...strict, estimated_cost_per_1000_questions: null, failed_responses: 1 } },
  matched_successful_pairs: { question_count: 14, metrics: { baseline, strict } },
  quality: { baseline: { status: 'pending', human_approved_good_answers: null }, strict: { status: 'pending', human_approved_good_answers: null } },
  exchange_rate: { status: 'verified', usd_to_inr: 83, date: '2026-12-11', source: 'fixture source' },
  questions: [
    { question_id: 'Q01', question: 'How do I store cold brew?', category: 'storage' },
    { question_id: 'Q02', question: 'What is the caffeine content?', category: 'caffeine' },
  ],
  results: {
    baseline: [{ question_id: 'Q01', question: 'How do I store cold brew?', category: 'storage', actual_answer: '=raw answer', review_status: 'approved', quality_score: 1 }],
    strict: [{ question_id: 'Q01', actual_answer: 'Service unavailable', response_status: 'api_failure', input_tokens: null, review_status: 'pending', proposed_review: { verdict: 'FAIL' } }],
  },
};

test('comparison selects identical measured questions and preserves failures in full-run metrics', () => {
  assert.equal(comparisonSample(fixture).matched, 14);
  const [base, improved] = comparisonRows(fixture);
  assert.equal(reduction(base.average_total_tokens, improved.average_total_tokens), 50);
  assert.equal(reduction(base.estimated_cost_per_1000, improved.estimated_cost_per_1000), 50);
  assert.equal(improved.estimated_cost_per_1000, 83);
  assert.equal(improved.review_status, 'pending');
  assert.equal(improved.human_approved_good_answers, null);
  assert.equal(fixture.metrics.strict.failed_responses, 1);
  assert.equal(comparisonRows({ ...fixture, matched_successful_pairs: null })[1].estimated_cost_per_1000, null);
});

test('projections preserve negative savings and handle zero or unavailable baselines', () => {
  assert.deepEqual(projectCost(2, 3, '10000'), { baseline: 20, strict: 30, monthly: -10, annual: -120, percentage: -50 });
  assert.equal(projectCost(0, 1, 1000).percentage, null);
  assert.equal(projectCost(null, 1, 1000), null);
  assert.equal(reduction(5, 5), 0);
  for (const invalid of ['', 999, 2000.5, 100001, 'abc']) {
    assert.equal(validVolume(invalid), false);
    assert.equal(projectCost(2, 3, invalid), null);
  }
});

test('currency uses verified INR provenance and preserves null and zero', () => {
  const unknown = { exchange_rate: { status: 'source_unavailable', usd_to_inr: 83 } };
  assert.deepEqual(getCurrency(unknown), { code: 'USD', multiplier: 1 });
  assert.equal(getCurrency(fixture).code, 'INR');
  assert.match(formatMoney(-0.25, 'INR'), /-₹0\.25/);
  assert.match(formatMoney(0.00025, 'USD'), /\$0\.0003/);
  assert.equal(formatMoney(null), 'Unavailable');
  assert.equal(formatNumber(0), '0');
});

test('explorer searches actual wording and IDs, and proposed failures stay pending', () => {
  const questions = groupOfficialQuestions(fixture);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].baseline.actual_answer, '=raw answer');
  assert.equal(questions[0].strict.input_tokens, null);
  assert.equal(filterQuestions(questions, { search: 'q02' })[0].category, 'caffeine');
  assert.equal(filterQuestions(questions, { search: 'cold BREW', category: 'storage', review: 'pending' }).length, 1);
  assert.equal(filterQuestions(questions, { review: 'fail' }).length, 0);
  assert.equal(filterQuestions(questions, { review: 'pass' }).length, 1);
  assert.equal(filterQuestions(questions, { review: 'missing' }).length, 1);
  assert.equal(reviewLabel({ review_status: 'approved', quality_score: 0 }), 'fail');
});

test('exports preserve approved and pending flags and sanitize spreadsheet text', () => {
  for (const value of ['=SUM(1)', ' \t+4', '@foo', '-123', '\nplain', '＝1']) {
    assert.ok(encodeCsvCell(value).startsWith('"\''), value);
  }
  assert.equal(encodeCsvCell(-42), '"-42"');
  assert.equal(encodeCsvCell('text "quote"'), '"text ""quote"""');
  const csv = buildExport('detail', fixture, fixture).text;
  assert.match(csv, /"'=raw answer"/);
  assert.match(csv, /"api_failure".*"pending"/);
  assert.match(csv, /"Q02".*"missing"/);
  const comparison = buildExport('comparison', fixture, fixture).text;
  assert.match(comparison, /"baseline"|Baseline/);
  assert.match(comparison, /"pricing_source"/);
  const json = JSON.parse(buildExport('summary', { ...fixture, private_value: 'not exported' }).text);
  assert.equal(json.suite, 'official');
  assert.equal(json.quality.strict.human_approved_good_answers, null);
  assert.equal(json.private_value, undefined);
  assert.equal(json.results, undefined);
});

test('malformed payloads surface an error and hybrid data cannot serve as official data', () => {
  assert.equal(validateAnalytics(fixture, 'official', true), fixture);
  assert.throws(() => validateAnalytics({ ...fixture, suite: 'hybrid' }, 'official'));
  assert.throws(() => validateAnalytics({ ...fixture, results: { baseline: [] } }, 'official', true));
  assert.throws(() => validateAnalytics({ ...fixture, metrics: { baseline: {} } }, 'official'));
});
