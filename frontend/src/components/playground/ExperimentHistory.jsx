import { useState } from 'react';
import Button from '../common/Button.jsx';
import { downloadFile } from '../../utils/download.js';
import { formatMoney, formatNumber, formatSeconds } from '../../utils/formatters.js';
import {
  experimentExport, experimentStatus, filterExperiments, MODE_ORDER, PLAYGROUND_MODES, summarizeExperiments,
} from '../../utils/playgroundUtils.js';
import { CopyAction, ModeComparison, SingleResponse } from './ExperimentResponse.jsx';

export const formatTimestamp = (value) => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function ExperimentHistory({ experiments, running, clear, knowledge }) {
  const [filters, setFilters] = useState({ search: '', mode: '', status: '' });
  const [selected, setSelected] = useState([]);
  const visible = filterExperiments(experiments, filters);
  const exported = experiments.filter((item) => selected.includes(item.id) && item.finished && item.results.length > 0);
  const filter = (key) => (event) => setFilters({ ...filters, [key]: event.target.value });
  const statuses = ['Running', 'Completed', 'Partial results', 'Failed', 'Interrupted'];

  return (
    <section className="pg-stack" aria-labelledby="experiment-history">
      <div className="pg-surface">
        <h2 id="experiment-history" className="text-2xl font-semibold">Experiment history</h2>
        <p className="mt-1 text-sm text-muted">Manual experiments live in this admin session and clear on refresh, sign-out, or session expiry.</p>
        {experiments.length > 0 && (
          <>
            <div className="pg-history-filters mt-4">
              <label>Search question or ID<input type="search" value={filters.search} onChange={filter('search')} /></label>
              <label>Mode<select value={filters.mode} onChange={filter('mode')}>
                <option value="">All modes</option>
                {MODE_ORDER.map((mode) => <option value={mode} key={mode}>{PLAYGROUND_MODES[mode].name}</option>)}
              </select></label>
              <label>Status<select value={filters.status} onChange={filter('status')}>
                <option value="">All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}
              </select></label>
            </div>
            <div className="pg-actions mt-3">
              <Button variant="secondary" disabled={!exported.length} onClick={() => downloadFile(experimentExport(exported, 'json'))}>Export selected JSON</Button>
              <Button variant="secondary" disabled={!exported.length} onClick={() => downloadFile(experimentExport(exported, 'csv'))}>Export selected CSV</Button>
              <Button variant="secondary" disabled={running} onClick={() => { clear(); setSelected([]); }}>Clear session history</Button>
            </div>
            <p className="mt-2 text-xs text-muted">{visible.length} of {experiments.length} experiments · {exported.length} selected for export</p>
          </>
        )}
      </div>
      {!visible.length && <p className="pg-surface text-sm text-muted">{experiments.length ? 'No experiments match these filters.' : 'No experiments yet. Run a single mode or compare modes to begin.'}</p>}
      {visible.map((experiment) => {
        const totals = summarizeExperiments([experiment]);
        const result = experiment.results[0];
        return (
          <article key={experiment.id} className="pg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{experiment.id} · {formatTimestamp(experiment.timestamp)}</p>
              <label className="inline-flex items-center gap-2 text-xs">
                <input type="checkbox" checked={selected.includes(experiment.id)} disabled={!experiment.finished || !experiment.results.length}
                  aria-label={`Select ${experiment.id} for export`} onChange={(event) => setSelected(event.target.checked
                    ? [...selected, experiment.id] : selected.filter((id) => id !== experiment.id))} /> Select for export
              </label>
            </div>
            <p className="mt-2 font-semibold">{experiment.question}</p>
            <p className="mt-1 text-sm text-muted">{experiment.modes.map((mode) => PLAYGROUND_MODES[mode].name).join(' · ')} · {experimentStatus(experiment)}</p>
            <p className="my-2 text-xs text-muted">
              Known total tokens {formatNumber(totals.totals.value)} ({totals.totals.count}/{totals.modeRuns}) · Known estimate {formatMoney(totals.cost.value, 'USD', 6)} ({totals.cost.count}/{totals.modeRuns}) · Avg latency {formatSeconds(totals.latency.value)}
            </p>
            <CopyAction text={experiment.question} label="Copy question" />
            {experiment.results.length > 0 && (
              <details className="pg-examples mt-3">
                <summary>Open experiment details</summary>
                <div className="mt-3">
                  {experiment.kind === 'compare' ? <ModeComparison experiment={experiment} knowledge={knowledge} />
                    : <SingleResponse result={result} question={experiment.question} knowledge={knowledge} />}
                </div>
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}
