import { comparisonRows, getCurrency, groupOfficialQuestions, MODES } from './analyticsUtils.js';

export function encodeCsvCell(value) {
  if (value == null) return '""';
  let text = Array.isArray(value) ? value.join(' | ') : String(value);
  // Quoting prevents column breaks. A leading apostrophe also disables formulas in spreadsheets.
  if (typeof value !== 'number' && (/^[\s\u0000-\u001f\ufeff]*[=+@\-＝＋＠－]/u.test(text) || /^[\t\r\n]/u.test(text))) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

export function toCsv(records) {
  const keys = Object.keys(records[0] ?? {});
  if (!keys.length) return '';
  return [keys.map(encodeCsvCell).join(','), ...records.map(
    (row) => keys.map((key) => encodeCsvCell(row[key])).join(','),
  )].join('\r\n') + '\r\n';
}

export function buildExport(type, summary, detail) {
  const metadata = { run_id: summary.run_id, model: summary.model, started_at: summary.started_at };
  if (type === 'summary') {
    // Export only the official summary envelope and omit full answers.
    const { status, suite, metrics, quality, pricing, exchange_rate, comparison, matched_successful_pairs } = summary;
    return {
      text: JSON.stringify({ ...metadata, status, suite, metrics, quality, pricing, exchange_rate, comparison, matched_successful_pairs }, null, 2),
      mime: 'application/json', file: 'evaluation-summary.json',
    };
  }
  if (type === 'comparison') {
    return {
      text: toCsv(comparisonRows(summary).map((row) => ({
        ...metadata, ...row, usd_to_inr: getCurrency(summary).code === 'INR' ? summary.exchange_rate.usd_to_inr : null,
        fx_date: summary.exchange_rate?.date, fx_source: summary.exchange_rate?.source,
        pricing_verified_on: summary.pricing?.verified_on, pricing_source: summary.pricing?.source_url,
      }))),
      mime: 'text/csv;charset=utf-8', file: 'official-comparison.csv',
    };
  }
  const rows = groupOfficialQuestions(detail).flatMap((question) => MODES.map((mode) => {
    const row = question[mode];
    return {
      ...metadata, question_id: question.id, mode, category: question.category, question: question.question,
      expected_answer: question.expected_answer, pass_criteria: question.pass_criteria, actual_answer: row?.actual_answer,
      input_tokens: row?.input_tokens, output_tokens: row?.output_tokens, total_tokens: row?.total_tokens,
      latency_s: row?.latency_s, estimated_api_cost_usd: row?.estimated_api_cost_usd,
      retrieved_kb_ids: row?.retrieved_kb_ids, kb_entries_sent: row?.kb_entries_sent, api_called: row?.api_called,
      response_source: row?.response_source, response_status: row?.response_status ?? 'missing', error_code: row?.error_code,
      review_status: row?.review_status ?? 'missing', quality_score: row?.quality_score, review_notes: row?.review_notes,
      proposed_verdict: row?.proposed_review?.verdict, proposed_notes: row?.proposed_review?.notes,
    };
  }));
  return { text: toCsv(rows), mime: 'text/csv;charset=utf-8', file: 'evaluation-results.csv' };
}
