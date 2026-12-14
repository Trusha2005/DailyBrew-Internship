import { getResponseMetadata } from '../services/chatMetadata.js';
import { reduction } from './analyticsUtils.js';
import { toCsv } from './analyticsExport.js';

export const MAX_QUESTION_LENGTH = 2000;
export const PLAYGROUND_MODES = {
  baseline: { name: 'Baseline', description: 'Sends the complete knowledge base with every question.', purpose: 'Original reference implementation.' },
  strict: { name: 'Smart Strict', description: 'Retrieves relevant entries and answers using approved Daily Brew information.', purpose: 'Official optimized implementation.' },
  hybrid: { name: 'Smart Hybrid', description: 'Combines retrieved company information with permitted general coffee knowledge.', purpose: 'Optional enhancement.' },
};
export const MODE_ORDER = Object.keys(PLAYGROUND_MODES);
export const STATUS = {
  api_success: 'Generated response', local: 'Local response', api_failure: 'API failure',
  error: 'Request failed', interrupted: 'Interrupted', unavailable: 'Status unavailable',
};

export function cleanTestText(text) {
  if (typeof text !== 'string') return null;
  return text.replace(/\bgsk_[\w-]{16,}\b/g, '[redacted]')
    .replace(/\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+\b/g, '[redacted]')
    .replace(/\b((?:GROQ_API_KEY|JWT_SECRET_KEY|ADMIN_PASSWORD_HASH|ADMIN_PASSWORD)\s*[=:]\s*)[^\r\n,;]+/gi, '$1[redacted]');
}

export function checkExperiment(question, modes, kind) {
  if (!question.trim() || [...question].length > MAX_QUESTION_LENGTH) return 'Enter a question of 1 to 2,000 characters.';
  if (cleanTestText(question) !== question) return 'Remove credentials from the question before running this experiment.';
  if (modes.length < (kind === 'compare' ? 2 : 1)) return 'Select at least two modes to compare.';
  return '';
}

const safeErrors = {
  configuration: 'Groq configuration is unavailable. Check the backend configuration before trying again.',
  rate_limit: 'Groq reached a rate limit for this request. You can run a new experiment when ready.',
  authentication: 'The provider rejected the backend credentials.',
  kb_unavailable: 'The knowledge base is unavailable.',
};

export async function runSelectedModes({ question, modes, signal, request, started, completed }) {
  for (const mode of modes) {
    if (signal.aborted) break;
    started(mode);
    let result;
    let sessionExpired = false;
    try {
      const response = await request(question, mode, { signal });
      if (response?.mode !== mode) throw new Error('Unexpected response from the backend.');
      result = {
        ...getResponseMetadata(response), mode, question: cleanTestText(response.question),
        answer: cleanTestText(response.answer), notice: null,
      };
    } catch (error) {
      const metadata = error.metadata;
      sessionExpired = error.status === 401;
      result = {
        ...metadata, mode, question: null, answer: null,
        response_status: signal.aborted ? 'interrupted' : metadata?.response_status ?? 'error',
        notice: signal.aborted ? 'The browser stopped waiting. Provider usage may be unknown.'
          : safeErrors[metadata?.error_code] ?? (error.name === 'ApiError' ? error.message : 'The backend response could not be read.'),
      };
    }
    completed({ ...result, response_status: result.response_status ?? 'unavailable', timestamp: new Date().toISOString() });
    if (signal.aborted || sessionExpired) break;
  }
}

export function isSuccess(result) {
  return result?.response_status === 'api_success' || result?.response_status === 'local';
}

export function compareResults(base, other) {
  if (!isSuccess(base) || !isSuccess(other)) return null;
  const samePricing = base.estimated_cost_currency && base.estimated_cost_currency === other.estimated_cost_currency
    && base.pricing_basis && (base.pricing_basis === other.pricing_basis || (other.api_called === false && other.estimated_cost === 0));
  return {
    input: reduction(base.input_tokens, other.input_tokens),
    total: reduction(base.total_tokens, other.total_tokens),
    cost: samePricing ? reduction(base.estimated_cost, other.estimated_cost) : null,
    latency: reduction(base.latency_s, other.latency_s),
  };
}

export function experimentStatus(experiment) {
  if (!experiment.finished) return 'Running';
  const successes = experiment.results.filter(isSuccess).length;
  if (successes === experiment.modes.length) return 'Completed';
  if (successes > 0) return 'Partial results';
  return experiment.results.some((result) => result.response_status === 'interrupted') ? 'Interrupted' : 'Failed';
}

export function filterExperiments(experiments, { search = '', mode = '', status = '' } = {}) {
  const term = search.trim().toLowerCase();
  return experiments.filter((item) => (
    (!mode || item.modes.includes(mode))
    && (!status || experimentStatus(item) === status)
    && `${item.id} ${item.question}`.toLowerCase().includes(term)
  ));
}

function knownTotals(records, key) {
  const known = records.map((item) => item[key]).filter(Number.isFinite);
  return { value: known.length ? known.reduce((total, value) => total + value, 0) : null, count: known.length };
}

export function summarizeExperiments(experiments) {
  const results = experiments.flatMap((item) => item.results);
  const costs = results.map((item) => ({
    usd: item.estimated_cost_currency === 'USD' ? item.estimated_cost : null,
  }));
  const latency = knownTotals(results, 'latency_s');
  return {
    experiments: experiments.length, modeRuns: results.length,
    apiRequests: results.filter((item) => item.api_called === true).length,
    unknownRequests: results.filter((item) => typeof item.api_called !== 'boolean').length,
    input: knownTotals(results, 'input_tokens'), output: knownTotals(results, 'output_tokens'),
    totals: knownTotals(results, 'total_tokens'), cost: knownTotals(costs, 'usd'),
    latency: { value: latency.count ? latency.value / latency.count : null, count: latency.count },
    successes: results.filter(isSuccess).length,
    failures: results.filter((item) => ['api_failure', 'error'].includes(item.response_status)).length,
    unknownResponses: results.filter((item) => ['interrupted', 'unavailable'].includes(item.response_status)).length,
    distribution: MODE_ORDER.map((mode) => [mode, results.filter((item) => item.mode === mode).length]),
  };
}

export function experimentExport(experiments, type) {
  const rows = experiments.flatMap((experiment) => experiment.results.map((result) => ({
    dataset: 'manual_playground_experiments', experiment_id: experiment.id,
    experiment_type: experiment.kind, experiment_status: experimentStatus(experiment),
    selected_modes: experiment.modes, timestamp: result.timestamp,
    question: cleanTestText(result.question ?? experiment.question), answer: cleanTestText(result.answer), mode: result.mode,
    response_status: result.response_status, response_source: result.response_source ?? null,
    api_called: result.api_called ?? null, model: cleanTestText(result.model),
    intents: result.intents ?? null, retrieved_kb_ids: result.retrieved_kb_ids ?? null,
    retrieved_count: result.retrieved_count ?? null, input_tokens: result.input_tokens ?? null,
    output_tokens: result.output_tokens ?? null, total_tokens: result.total_tokens ?? null,
    latency_s: result.latency_s ?? null, estimated_cost: result.estimated_cost ?? null,
    estimated_cost_currency: result.estimated_cost_currency ?? null, pricing_basis: result.pricing_basis ?? null,
    error_code: result.error_code ?? null,
  })));
  return type === 'csv'
    ? { text: toCsv(rows), mime: 'text/csv;charset=utf-8', file: 'manual-playground-experiments.csv' }
    : { text: JSON.stringify(rows, null, 2) + '\n', mime: 'application/json', file: 'manual-playground-experiments.json' };
}
