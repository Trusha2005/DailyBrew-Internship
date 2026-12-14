export const MODES = ['baseline', 'strict'];
export const MODE_NAMES = { baseline: 'Baseline', strict: 'Smart Strict', hybrid: 'Smart Hybrid' };
export const isNumber = Number.isFinite;
export const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function validateAnalytics(payload, suite, detailed = false) {
  const modes = suite === 'official' ? MODES : ['hybrid'];
  if (payload?.suite !== suite || !['complete', 'partial', 'pending'].includes(payload.status)
      || !modes.every((mode) => isRecord(payload.metrics?.[mode]) && isRecord(payload.quality?.[mode]))
      || (detailed && !modes.every((mode) => Array.isArray(payload.results?.[mode])
        && payload.results[mode].every((row) => typeof row?.question_id === 'string')))) {
    throw new Error('The backend returned an unexpected evaluation format.');
  }
  return payload;
}

export function reduction(baseline, improved) {
  return isNumber(baseline) && baseline > 0 && isNumber(improved)
    ? ((baseline - improved) / baseline) * 100 : null;
}

export function comparisonSample(summary) {
  const matched = summary.matched_successful_pairs;
  if (matched?.question_count > 0 && MODES.every((mode) => isRecord(matched.metrics?.[mode]))) {
    return {
      metrics: matched.metrics, matched: matched.question_count,
      label: `${matched.question_count} matched questions with measured usage`,
    };
  }
  const complete = MODES.every((mode) => summary.metrics[mode].unprocessed_questions === 0);
  return { metrics: summary.metrics, matched: null, label: complete ? 'All recorded attempts' : 'Available attempts only' };
}

export function getCurrency(summary) {
  const rate = summary?.exchange_rate;
  return rate?.status === 'verified' && rate.date && rate.source && isNumber(rate.usd_to_inr) && rate.usd_to_inr > 0
    ? { code: 'INR', multiplier: rate.usd_to_inr } : { code: 'USD', multiplier: 1 };
}

export function reviewLabel(row) {
  if (!row) return 'missing';
  if (row.review_status !== 'approved') return 'pending';
  if (row.quality_score === 1) return 'pass';
  if (row.quality_score === 0) return 'fail';
  return 'pending';
}

export function groupOfficialQuestions(detail) {
  // The rubric includes all 15 questions even for a partial or unavailable run.
  const questions = new Map();
  for (const mode of MODES) {
    for (const row of detail.results[mode]) {
      const item = questions.get(row.question_id) ?? {};
      questions.set(row.question_id, {
        id: row.question_id, question: row.question, category: row.category,
        expected_answer: row.expected_answer, pass_criteria: row.pass_criteria,
        ...item, [mode]: row,
      });
    }
  }
  for (const rubric of Array.isArray(detail.questions) ? detail.questions : []) {
    if (!rubric?.question_id || typeof rubric.question !== 'string') continue;
    const saved = questions.get(rubric.question_id);
    questions.set(rubric.question_id, { id: rubric.question_id, ...rubric, ...saved });
  }
  return [...questions.values()].sort((left, right) => left.id.localeCompare(right.id));
}

export function filterQuestions(questions, { search = '', category = '', review = '' }) {
  const query = search.trim().toLowerCase();
  return questions.filter((item) => (
    `${item.id} ${item.question}`.toLowerCase().includes(query)
    && (!category || item.category === category)
    && (!review || MODES.some((mode) => reviewLabel(item[mode]) === review))
  ));
}

export const MIN_VOLUME = 1000;
export const MAX_VOLUME = 100_000;

export function validVolume(value) {
  const volume = Number(value);
  return Number.isInteger(volume) && volume >= MIN_VOLUME && volume <= MAX_VOLUME;
}

export function projectCost(baselinePerThousand, strictPerThousand, volume) {
  if (!validVolume(volume) || !isNumber(baselinePerThousand) || !isNumber(strictPerThousand)) return null;
  const baseline = baselinePerThousand * Number(volume) / 1000;
  const strict = strictPerThousand * Number(volume) / 1000;
  return {
    baseline, strict, monthly: baseline - strict, annual: (baseline - strict) * 12,
    percentage: reduction(baseline, strict),
  };
}

export function comparisonRows(summary) {
  const sample = comparisonSample(summary);
  const currency = getCurrency(summary);
  return MODES.map((mode) => {
    const metrics = sample.metrics[mode];
    const cost = metrics.estimated_cost_per_1000_questions;
    return {
      version: mode === 'strict' ? 'Smart Strict (Mine)' : MODE_NAMES[mode],
      sample: sample.label,
      average_input_tokens: metrics.average_input_tokens,
      average_output_tokens: metrics.average_output_tokens,
      average_total_tokens: metrics.average_total_tokens,
      estimated_cost_per_1000: isNumber(cost) ? cost * currency.multiplier : null,
      cost_currency: currency.code,
      estimated_usd_per_1000: cost,
      average_latency_seconds: metrics.average_latency_s,
      human_approved_good_answers: summary.quality[mode].human_approved_good_answers,
      review_status: summary.quality[mode].status,
      out_of: summary.quality[mode].out_of,
    };
  });
}
