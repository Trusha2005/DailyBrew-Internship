import { Activity, CircleCheck, Coins, Gauge } from 'lucide-react';
import { comparisonRows, comparisonSample, getCurrency, isNumber, MODES, MODE_NAMES, reduction } from '../../utils/analyticsUtils.js';
import { formatDate, formatMoney, formatNumber, formatPercent, formatSeconds } from '../../utils/formatters.js';
import ComparisonChart from './ComparisonChart.jsx';
import CostProjection from './CostProjection.jsx';

function MetricCard({ icon: Icon, label, value, note, delta }) {
  const tone = isNumber(delta) && delta !== 0 ? (delta > 0 ? 'text-success' : 'text-error') : 'text-espresso';
  return (
    <div className="lab-card lab-metric">
      <span className="lab-metric-icon"><Icon aria-hidden="true" size={17} /></span>
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className={`font-display text-[clamp(1.4rem,2.3vw,2.15rem)] leading-tight ${tone}`}>{value}</p>
      <p className="mt-auto text-xs text-muted">{note}</p>
    </div>
  );
}

function EvaluationStatus({ summary }) {
  const reviewed = MODES.every((mode) => summary.quality[mode].status === 'approved');
  const status = {
    complete: reviewed ? 'Complete and reviewed' : 'Complete · quality review pending',
    partial: 'Partially complete', pending: 'Evaluation unavailable',
  }[summary.status];
  return (
    <section className="lab-status" aria-label="Evaluation status">
      <div>
        <p className="eyebrow text-coffee">Official evaluation</p>
        <p className="mt-1 font-semibold">{status}</p>
        <p className="text-xs text-muted">{formatDate(summary.started_at)} · {summary.model ?? 'Model unavailable'} · {formatNumber(summary.metrics.baseline.total_questions)} questions</p>
      </div>
      <div className="flex flex-col gap-1 text-xs text-muted">
        {MODES.map((mode) => {
          const stats = summary.metrics[mode];
          const quality = summary.quality[mode];
          return <p key={mode}><strong className="text-espresso">{MODE_NAMES[mode]}</strong> · {formatNumber(stats.successful_responses)} API successes · {formatNumber(stats.local_responses)} local · {formatNumber(stats.failed_responses)} failed · {formatNumber(stats.unprocessed_questions)} missing · {formatNumber(quality.human_reviewed_count)}/{formatNumber(quality.out_of)} human-reviewed</p>;
        })}
      </div>
    </section>
  );
}

function OfficialComparisonTable({ summary }) {
  const rows = comparisonRows(summary);
  const currency = getCurrency(summary);
  return (
    <section className="lab-card" aria-labelledby="official-table">
      <h2 id="official-table" className="text-2xl font-semibold">Official assignment comparison</h2>
      <p className="mt-1 text-sm text-muted">{rows[0].sample}. Quality covers the full 15-question set.</p>
      <div className="lab-table-scroll" role="region" aria-label="Scrollable official comparison table" tabIndex={0}>
        <table className="lab-table">
          <thead><tr>
            <th scope="col">Version</th><th scope="col">Avg input tokens</th><th scope="col">Avg output tokens</th>
            <th scope="col">Est. cost / 1,000 ({currency.code === 'INR' ? '₹' : 'USD'})</th>
            <th scope="col">Avg latency (s)</th><th scope="col">Good answers (out of 15)</th>
          </tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.version}>
              <th scope="row">{row.version}</th><td>{formatNumber(row.average_input_tokens)}</td>
              <td>{formatNumber(row.average_output_tokens)}</td><td>{formatMoney(row.estimated_cost_per_1000, row.cost_currency)}</td>
              <td>{formatSeconds(row.average_latency_seconds)}</td>
              <td>{isNumber(row.human_approved_good_answers) ? `${row.human_approved_good_answers}/${row.out_of}` : 'Pending review'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {summary.matched_successful_pairs?.question_count < summary.metrics.baseline.total_questions && (
        <p className="mt-3 text-xs text-muted">A failed or unmeasured attempt stays in the evaluation status and Explorer. Complete-run token and cost changes require measured usage for every official question.</p>
      )}
    </section>
  );
}

function qualityBars(summary) {
  return [
    ['Good', 'Human-approved good', (quality) => quality.human_approved_pass_count],
    ['Bad', 'Human-approved bad', (quality) => quality.human_approved_fail_count],
    ['Pending', 'Pending reviews on recorded attempts', (quality, stats) => (
      isNumber(stats.recorded_questions) && isNumber(quality.human_reviewed_count)
        ? stats.recorded_questions - quality.human_reviewed_count : null
    )],
    ['Failed', 'Failed responses', (quality, stats) => stats.failed_responses],
    ['Missing', 'Missing responses', (quality, stats) => stats.unprocessed_questions],
  ].map(([short, label, value]) => ({
    short, label, baseline: value(summary.quality.baseline, summary.metrics.baseline),
    strict: value(summary.quality.strict, summary.metrics.strict),
  }));
}

export default function PerformanceOverview({ summary }) {
  const sample = comparisonSample(summary);
  const { baseline, strict } = sample.metrics;
  const currency = getCurrency(summary);
  const money = (value) => formatMoney(isNumber(value) ? value * currency.multiplier : null, currency.code);
  const costCaption = currency.code === 'INR'
    ? `Per 1,000 questions · INR conversion from ${summary.exchange_rate.source}, ${formatDate(summary.exchange_rate.date)}`
    : 'Per 1,000 questions · USD, verified INR conversion unavailable';
  const compare = (short, field, label) => ({ short, label, baseline: baseline[field], strict: strict[field] });
  const costChange = reduction(baseline.estimated_cost_per_1000_questions, strict.estimated_cost_per_1000_questions);
  const tokenChange = sample.matched || MODES.every((mode) => (
    isNumber(summary.metrics[mode].total_questions) && summary.metrics[mode].rows_with_token_usage === summary.metrics[mode].total_questions
  )) ? reduction(baseline.average_total_tokens, strict.average_total_tokens) : null;
  const latencyChange = sample.matched || MODES.every((mode) => summary.metrics[mode].unprocessed_questions === 0)
    ? reduction(baseline.average_latency_s, strict.average_latency_s) : null;
  const reviewed = MODES.every((mode) => summary.quality[mode].status === 'approved'
    && isNumber(summary.quality[mode].human_approved_good_answers));

  return (
    <div className="lab-stack">
      <EvaluationStatus summary={summary} />
      <div className="lab-kpis">
        <MetricCard icon={Activity} label="Token reduction" value={formatPercent(tokenChange)} delta={tokenChange}
          note={`Baseline ${formatNumber(baseline.average_total_tokens)} · Strict ${formatNumber(strict.average_total_tokens)} average total tokens`} />
        <MetricCard icon={Coins} label="Cost savings" value={formatPercent(costChange)} delta={costChange}
          note={`Baseline ${money(baseline.estimated_cost_per_1000_questions)} · Strict ${money(strict.estimated_cost_per_1000_questions)} per 1,000`} />
        <MetricCard icon={Gauge} label="Response time" value={formatSeconds(strict.average_latency_s)} delta={latencyChange}
          note={`Baseline ${formatSeconds(baseline.average_latency_s)} · ${isNumber(latencyChange) ? `${formatPercent(Math.abs(latencyChange))} ${latencyChange > 0 ? 'faster' : latencyChange < 0 ? 'slower' : 'change'}` : 'Change unavailable'}`} />
        <MetricCard icon={CircleCheck} label="Answer quality" value={reviewed ? `${summary.quality.strict.human_approved_good_answers}/15` : 'Pending review'}
          note={reviewed ? `Baseline ${summary.quality.baseline.human_approved_good_answers}/15 · Smart Strict shown`
            : `Baseline ${formatNumber(summary.quality.baseline.human_reviewed_count)}/15 reviewed · Strict ${formatNumber(summary.quality.strict.human_reviewed_count)}/15 reviewed`} />
      </div>
      <OfficialComparisonTable summary={summary} />
      <div className="lab-two">
        <ComparisonChart title="Context & token usage" caption="Retrieval limits input context to relevant entries. Output length can vary."
          data={[compare('Input', 'average_input_tokens'), compare('Output', 'average_output_tokens'), compare('Total', 'average_total_tokens')]} />
        <ComparisonChart title="Estimated API cost" caption={costCaption}
          data={[compare('Per 1,000', 'estimated_cost_per_1000_questions')]} format={money} />
        <ComparisonChart title="Response latency" caption="Network conditions, provider load and response length influence elapsed time."
          data={[compare('Average', 'average_latency_s')]} format={formatSeconds} axis={(value) => `${formatNumber(value)} s`} />
        <ComparisonChart title="Answer quality & delivery" caption="Pending reviews are unscored. Delivery failures are counted separately and may overlap with review status."
          data={qualityBars(summary)} integer scale={[0, 15]} />
      </div>
      <CostProjection baselineCost={isNumber(baseline.estimated_cost_per_1000_questions) ? baseline.estimated_cost_per_1000_questions * currency.multiplier : null}
        strictCost={isNumber(strict.estimated_cost_per_1000_questions) ? strict.estimated_cost_per_1000_questions * currency.multiplier : null}
        currency={currency.code} sample={sample.label} />
    </div>
  );
}
