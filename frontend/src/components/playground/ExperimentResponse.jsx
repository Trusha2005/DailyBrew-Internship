import { useState } from 'react';
import { BookOpen, Coffee, Copy, RotateCcw } from 'lucide-react';
import { AnswerText, ResponseMetadata } from '../analytics/EvaluationExplorer.jsx';
import { formatLabel, formatMoney, formatNumber, formatPercent, formatSeconds, UNAVAILABLE } from '../../utils/formatters.js';
import { compareResults, experimentStatus, PLAYGROUND_MODES, STATUS } from '../../utils/playgroundUtils.js';

export function displayCost(result) {
  return formatMoney(result.estimated_cost, result.estimated_cost_currency ?? 'USD', 6);
}

export function experimentFields(result) {
  return [
    ['Input tokens', formatNumber(result.input_tokens)], ['Output tokens', formatNumber(result.output_tokens)],
    ['Total tokens', formatNumber(result.total_tokens)], ['Latency', formatSeconds(result.latency_s)],
    ['Estimated API cost', displayCost(result)], ['Knowledge entries', formatNumber(result.retrieved_count)],
    ['Detected intents', Array.isArray(result.intents) ? result.intents.map(formatLabel).join(', ') || 'None reported' : 'Not available'],
    ['Model', result.model ?? 'Not available'], ['API attempt', result.api_called === true ? 'Yes' : result.api_called === false ? 'No' : UNAVAILABLE],
    ['Response source', result.response_source === 'groq' ? 'Groq' : result.response_source === 'local' ? 'Local' : UNAVAILABLE],
  ];
}

export function CopyAction({ text, label = 'Copy response' }) {
  const [status, setStatus] = useState('');
  return (
    <div>
      <button className="pg-text-action" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(text); setStatus('Copied.'); }
        catch { setStatus('Could not copy. Select the text to copy it.'); }
      }}><Copy size={15} aria-hidden="true" /> {label}</button>
      <span className="ml-2 text-xs text-muted" role="status">{status}</span>
    </div>
  );
}

function RetrievedKnowledge({ result, knowledge }) {
  if (!Array.isArray(result.retrieved_kb_ids)) return <p className="text-sm text-muted">Knowledge context unavailable.</p>;
  if (!result.retrieved_kb_ids.length) return <p className="text-sm text-muted">No knowledge entries were selected.</p>;
  return (
    <details className="pg-examples" onToggle={(event) => { if (event.currentTarget.open) knowledge.load(); }}>
      <summary><BookOpen size={15} aria-hidden="true" /> {result.mode === 'baseline' ? 'Full knowledge context' : 'Retrieved context'} · {result.retrieved_kb_ids.length}</summary>
      <p className="mt-2 text-xs text-muted">These entries provide context. They do not verify which facts the answer used.</p>
      {knowledge.loading && <p className="mt-2 text-xs" role="status">Loading original knowledge text…</p>}
      {knowledge.error && <p className="mt-2 text-xs text-warning">The knowledge endpoint is unavailable. Recorded entry IDs are still listed.</p>}
      <ul className="mt-2 space-y-2">
        {result.retrieved_kb_ids.map((id) => {
          const entry = knowledge.entries?.get(id);
          return (
            <li className="rounded-control bg-cream/60 p-2 text-sm" key={id}>
              <details><summary>{id}{entry?.topic ? ` · ${formatLabel(entry.topic)}` : ''}</summary>
                <p className="mt-1 whitespace-pre-wrap">{entry?.text ?? 'Original text unavailable.'}</p>
              </details>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function AnswerBody({ result, rerun }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-coffee"><Coffee size={18} aria-hidden="true" /> Brew Buddy</p>
        <span className="pg-status">{STATUS[result.response_status]}</span>
      </div>
      <h3 className="mt-2 text-xl font-semibold">{PLAYGROUND_MODES[result.mode].name}</h3>
      <p className="mt-1 text-sm text-muted">{PLAYGROUND_MODES[result.mode].description}</p>
      {result.notice && <p className="mt-3 rounded-control bg-error-bg p-3 text-sm text-error">{result.notice}</p>}
      {result.answer && <AnswerText answer={result.answer} />}
      {!result.answer && !result.notice && <p className="mt-3 text-sm text-muted">No response text available.</p>}
      <div className="pg-actions mt-2">
        {result.answer && <CopyAction text={result.answer} />}
        {rerun && <button type="button" className="pg-text-action" disabled={rerun.disabled} onClick={rerun.action}>
          <RotateCcw size={15} aria-hidden="true" /> Run Again
        </button>}
      </div>
    </>
  );
}

export function SingleResponse({ result, question, knowledge, rerun }) {
  return (
    <div className="pg-response-layout">
      <article className="pg-surface pg-mode-result" data-mode={result.mode}>
        <p className="mb-3 border-b border-border pb-2 text-sm text-muted">{result.question ?? question}</p>
        <AnswerBody result={result} rerun={rerun} />
      </article>
      <aside className="pg-surface" aria-label="Behind the Brew">
        <h3 className="text-xl font-semibold">Behind the Brew</h3>
        <ResponseMetadata fields={experimentFields(result)} />
        <RetrievedKnowledge result={result} knowledge={knowledge} />
      </aside>
    </div>
  );
}

export function ModeComparison({ experiment, knowledge }) {
  const baseline = experiment.results.find(({ mode }) => mode === 'baseline');
  return (
    <section className="pg-stack" aria-labelledby="comparison-title">
      <div>
        <h2 className="text-2xl font-semibold" id="comparison-title">Same question. Different intelligence.</h2>
        <p className="mt-1 text-sm text-muted">{experiment.question}</p>
        <p className="mt-1 text-xs font-semibold text-coffee" role="status">{experimentStatus(experiment)} · {experiment.results.length} of {experiment.modes.length} mode runs recorded</p>
      </div>
      <div className={`pg-comparison ${experiment.modes.length === 3 ? 'pg-three' : ''}`}>
        {experiment.modes.map((mode) => {
          const result = experiment.results.find((item) => item.mode === mode);
          return (
            <article key={mode} className="pg-surface pg-mode-result" data-mode={mode}>
              {result ? <><AnswerBody result={result} /><ResponseMetadata fields={experimentFields(result)} /><RetrievedKnowledge result={result} knowledge={knowledge} /></>
                : <><h3 className="text-xl font-semibold">{PLAYGROUND_MODES[mode].name}</h3>
                  <p className="mt-2 text-sm text-muted" role="status">{experiment.finished ? 'Not run' : experiment.currentMode === mode ? 'Running this mode…' : 'Waiting to run'}</p></>}
            </article>
          );
        })}
      </div>
      {experiment.finished && (
        <section className="pg-surface" aria-label="Single-experiment comparison">
          <h3 className="text-xl font-semibold">Single-experiment measurements</h3>
          <p className="mt-1 text-sm text-muted">Changes use Baseline for this question. Negative percentages reflect an increase.</p>
          {baseline ? experiment.results.filter(({ mode }) => mode !== 'baseline').map((result) => {
            const diff = compareResults(baseline, result);
            return (
              <div key={result.mode} className="mt-3 border-t border-border pt-3">
                <p className="text-sm font-semibold">{PLAYGROUND_MODES[result.mode].name} vs Baseline</p>
                {diff ? <ResponseMetadata fields={[
                  ['Input token reduction', formatPercent(diff.input)], ['Total token reduction', formatPercent(diff.total)],
                  ['Estimated cost reduction', formatPercent(diff.cost)], ['Latency improvement', formatPercent(diff.latency)],
                ]} /> : <p className="text-sm text-muted">A usable result from both modes is required for a comparison.</p>}
              </div>
            );
          }) : <p className="mt-2 text-sm text-muted">Baseline measurements are unavailable for this experiment.</p>}
        </section>
      )}
    </section>
  );
}
