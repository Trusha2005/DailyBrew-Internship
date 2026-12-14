import { FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePlayground } from '../../context/PlaygroundContext.jsx';
import { getCurrency, isNumber, MODE_NAMES } from '../../utils/analyticsUtils.js';
import { formatDate, formatLabel, formatMoney, formatNumber, formatSeconds, UNAVAILABLE } from '../../utils/formatters.js';
import { PLAYGROUND_MODES, STATUS, summarizeExperiments } from '../../utils/playgroundUtils.js';
import { AnswerCard, ResponseMetadata } from './EvaluationExplorer.jsx';

export function PlaygroundAnalytics() {
  const { experiments } = usePlayground();
  if (!experiments.length) {
    return (
      <section className="lab-card lab-empty">
        <span className="lab-metric-icon mx-auto"><FlaskConical size={22} aria-hidden="true" /></span>
        <h2 className="mt-3 text-2xl font-semibold">Your next experiment starts here.</h2>
        <p className="mt-2 text-sm text-muted">Run a chatbot test in the Admin Chatbot Playground to explore its performance.</p>
        <Link className="mt-3 inline-block text-sm font-semibold underline" to="/admin/chatbot-testing">Open Chatbot Playground</Link>
      </section>
    );
  }
  const totals = summarizeExperiments(experiments);
  const coverage = (metric, format) => `${format(metric.value)} · ${metric.count}/${totals.modeRuns} measured`;
  return (
    <section className="lab-stack" aria-label="Authorized playground results">
      <article className="lab-card">
        <h2 className="text-2xl font-semibold">Manual playground experiments</h2>
        <p className="mt-2 text-sm text-muted">Counts reflect this admin session. Each comparison is one experiment with a separate run for each mode. Failed or interrupted requests can have unknown usage.</p>
        <ResponseMetadata fields={[
          ['Experiments', totals.experiments], ['Mode runs', totals.modeRuns],
          ['Recorded Groq attempts', totals.apiRequests], ['Unknown API status', totals.unknownRequests],
          ['Known input tokens', coverage(totals.input, formatNumber)], ['Known output tokens', coverage(totals.output, formatNumber)],
          ['Known estimated cost', coverage(totals.cost, (value) => formatMoney(value, 'USD', 6))],
          ['Average measured latency', coverage(totals.latency, formatSeconds)],
          ['Successful runs', totals.successes], ['Failed runs', totals.failures], ['Interrupted or unknown runs', totals.unknownResponses],
          ['Mode distribution', totals.distribution.map(([mode, count]) => `${PLAYGROUND_MODES[mode].name} ${count}`).join(' · ')],
        ]} />
        <Link className="text-sm font-semibold underline" to="/admin/chatbot-testing">Open Chatbot Playground</Link>
      </article>
      {experiments.flatMap((item) => item.results.map((record) => (
        <article className="lab-card" key={`${item.id}-${record.mode}`}>
          <p className="eyebrow mb-2 text-coffee">{item.id}</p>
          <h3 className="text-xl font-semibold">{item.question}</h3>
          <ResponseMetadata fields={[
            ['Mode', MODE_NAMES[record.mode]], ['Intents', record.intents?.join(', ')],
            ['Retrieved IDs', record.retrieved_kb_ids?.join(', ')], ['Retrieved count', formatNumber(record.retrieved_count)],
            ['Input tokens', formatNumber(record.input_tokens)], ['Output tokens', formatNumber(record.output_tokens)],
            ['Total tokens', formatNumber(record.total_tokens)], ['Latency', formatSeconds(record.latency_s)],
            ['Estimated cost', formatMoney(record.estimated_cost, record.estimated_cost_currency ?? 'USD', 6)],
            ['Source', formatLabel(record.response_source)], ['API request', record.api_called === true ? 'Yes' : record.api_called === false ? 'No' : UNAVAILABLE],
            ['Status', STATUS[record.response_status]], ['Timestamp', new Date(record.timestamp).toLocaleString('en-IN')],
          ]} />
        </article>
      )))}
    </section>
  );
}

export function HybridAnalysis({ data }) {
  const rows = data.results.hybrid;
  const metrics = data.metrics.hybrid;
  const review = data.quality.hybrid;
  const currency = getCurrency(data);
  return (
    <section className="lab-stack" aria-labelledby="hybrid-title">
      <div className="lab-card">
        <p className="eyebrow text-coffee">Optional enhancement</p>
        <h2 className="my-2 text-2xl font-semibold" id="hybrid-title">Hybrid evaluation</h2>
        <p className="text-sm text-muted">The hybrid assistant can offer general coffee guidance. Its separate questions assess different capabilities from the official comparison.</p>
        {data.status === 'pending' ? <p className="mt-4 text-sm">No saved hybrid evaluation is available.</p> : (
          <>
            <ResponseMetadata fields={[
              ['Evaluation date', formatDate(data.started_at)], ['Model', data.model],
              ['Recorded questions', `${formatNumber(metrics.recorded_questions)}/${formatNumber(metrics.total_questions)}`],
              ['API successes', formatNumber(metrics.successful_responses)], ['Local replies', formatNumber(metrics.local_responses)],
              ['Failed', formatNumber(metrics.failed_responses)], ['Missing', formatNumber(metrics.unprocessed_questions)],
              ['Avg input tokens', formatNumber(metrics.average_input_tokens)], ['Avg output tokens', formatNumber(metrics.average_output_tokens)],
              ['Avg total tokens', formatNumber(metrics.average_total_tokens)], ['Avg latency', formatSeconds(metrics.average_latency_s)],
              ['Estimated run cost', formatMoney(isNumber(metrics.estimated_total_api_cost) ? metrics.estimated_total_api_cost * currency.multiplier : null, currency.code, 6)],
              ['Human quality review', review.status === 'approved' && isNumber(review.human_approved_good_answers)
                ? `${review.human_approved_good_answers}/${review.out_of} good` : 'Pending review'],
            ]} />
            {review.status !== 'approved' && isNumber(review.proposed_good_answers) && (
              <p className="text-sm text-coffee">Proposed score · {review.proposed_good_answers}/{review.out_of} · awaiting human approval</p>
            )}
          </>
        )}
      </div>
      {rows.length > 0 && (
        <div className="lab-card">
          <h3 className="text-xl font-semibold">Saved hybrid responses</h3>
          {!rows.some((row) => row.category?.includes('medical')) && <p className="my-2 text-sm text-muted">This saved hybrid set has no medical safety question. The official Explorer includes the recorded medical safety case.</p>}
          <div className="mt-3 space-y-2">
            {rows.map((row) => (
              <details key={row.question_id} className="lab-disclosure">
                <summary>{row.question_id} · {row.question}</summary>
                <p className="my-2 text-sm text-muted">{formatLabel(row.category)} · Expected {row.expected_answer}</p>
                <AnswerCard row={row} mode="hybrid" entries={data.knowledge_entries} currency={currency} />
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
