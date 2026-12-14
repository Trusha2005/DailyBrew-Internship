// Keep provider measurements separate from the text displayed in the chat.
export function getResponseMetadata(data) {
  if (!data || typeof data !== 'object' || !('response_status' in data)) return null;
  const number = (value) => Number.isFinite(value) ? value : null;
  const ids = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string') ? [...value] : null;
  return {
    input_tokens: number(data.input_tokens),
    output_tokens: number(data.output_tokens),
    total_tokens: number(data.total_tokens),
    latency_s: number(data.latency_s),
    estimated_cost: number(data.estimated_cost),
    estimated_cost_currency: data.estimated_cost_currency === 'USD' ? 'USD' : null,
    pricing_basis: typeof data.pricing_basis === 'string' ? data.pricing_basis : null,
    model: typeof data.model === 'string' ? data.model : null,
    error_code: ['configuration', 'rate_limit', 'authentication', 'network', 'kb_unavailable',
      'model_access', 'invalid_request', 'provider_status', 'provider_error', 'missing_usage',
      'empty_answer', 'unexpected'].includes(data.error_code) ? data.error_code : null,
    intents: ids(data.intents),
    retrieved_kb_ids: ids(data.retrieved_kb_ids),
    retrieved_count: number(data.retrieved_count),
    api_called: typeof data.api_called === 'boolean' ? data.api_called : null,
    response_source: ['groq', 'local'].includes(data.response_source) ? data.response_source : null,
    response_status: ['api_success', 'local', 'api_failure', 'error'].includes(data.response_status)
      ? data.response_status : null,
  };
}
