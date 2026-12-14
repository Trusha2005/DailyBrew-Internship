import { useEffect, useRef, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import { analyzeRetrieval } from '../../services/knowledgeService.js';
import { contextReduction } from '../../utils/knowledgeUtils.js';
import { formatLabel, formatNumber, formatPercent } from '../../utils/formatters.js';
import Button from '../common/Button.jsx';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import { TopicIcon } from './KnowledgeExplorer.jsx';

const EXAMPLES = [
  'How do I make cold brew at home?', 'How should I store coffee beans?',
  'How much caffeine is in cold brew?', 'Where is my order?',
  'Cold brew kitne din chalega?', 'Can I drink coffee during pregnancy?',
];
const MAX_QUESTION_LENGTH = 2000;

function ContextTiles({ entries, selected, onOpen, strict }) {
  return (
    <article className="k-surface">
      <h3 className="text-xl font-semibold">{strict ? 'Smart Strict' : 'Baseline'}</h3>
      <p className="mt-1 text-sm text-muted">{selected.size} of {entries.length} entries · {strict ? 'Retrieved context' : 'Full knowledge base'}</p>
      <div className="k-tiles mt-3">
        {entries.map((entry) => selected.has(entry.id) ? (
          <button key={entry.id} className={`k-tile ${strict ? 'k-tile-strict' : 'k-tile-full'}`} type="button"
            aria-label={`Inspect ${entry.id}, ${strict ? 'selected' : 'included in baseline'}`} onClick={() => onOpen(entry)}>{entry.id}</button>
        ) : <span key={entry.id} className="k-tile" aria-label={`${entry.id}, not selected`}>{entry.id}</span>)}
      </div>
      {strict && <p className="mt-3 text-xs text-muted">Muted tiles are unselected. Select a highlighted tile to inspect it.</p>}
    </article>
  );
}

function RetrievalResult({ result, entries, onOpen }) {
  const selected = new Set(result.retrieved_kb_ids);
  const reduction = contextReduction(result.total_entries, result.retrieved_count);
  const showsScores = result.entries.some((entry) => Number.isFinite(entry.score));
  const corpusMatches = entries.length === result.total_entries && result.retrieved_kb_ids.every((id) => entries.some((entry) => entry.id === id));

  return (
    <div className="k-stack" aria-live="polite">
      <section className="k-surface" aria-label="Retrieval result">
        <p className="eyebrow text-coffee">Local retrieval</p>
        <p className="mt-1 text-lg font-semibold">{result.question}</p>
        <dl className="k-metrics mt-3">
          <div><dt>Detected intents</dt><dd>{result.intents.map(formatLabel).join(', ') || 'None reported'}</dd></div>
          <div><dt>Retrieved entries</dt><dd>{result.retrieved_count} of {result.total_entries}</dd></div>
          <div><dt>Local retrieval time</dt><dd>{formatNumber(result.latency_ms)} ms</dd></div>
          <div><dt>Knowledge entry reduction</dt><dd>{formatPercent(reduction)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-muted">Entry reduction measures context size by count. Performance Lab reports measured token and cost changes.</p>
        {result.status === 'no_match' && (
          <div className="mt-4 rounded-control bg-cream p-3 text-sm">
            <p className="font-semibold">No matching knowledge entries found.</p>
            <p>The local retriever selected no context. The question may still be on topic. Brew Buddy applies prompt and safety rules when deciding how to respond.</p>
          </div>
        )}
      </section>
      {corpusMatches ? (
        <div className="k-two">
          <ContextTiles entries={entries} selected={new Set(entries.map(({ id }) => id))} onOpen={onOpen} />
          <ContextTiles entries={entries} selected={selected} onOpen={onOpen} strict />
        </div>
      ) : <p className="k-surface text-sm text-warning">The corpus changed since this page loaded. Refresh the library to compare context tiles.</p>}
      {showsScores && <p className="text-xs text-muted">Scores are keyword relevance points. They do not measure answer accuracy or confidence.</p>}
      {result.entries.length > 0 && <div className="k-two">
        {result.entries.map((entry) => (
          <article className="k-surface" key={entry.id}>
            <div className="flex flex-wrap items-center gap-2 text-coffee">
              <TopicIcon topic={entry.topic} /><h3 className="text-xl font-semibold capitalize">{formatLabel(entry.topic)}</h3>
            </div>
            <p className="mt-1 text-xs text-coffee">{entry.id}{Number.isFinite(entry.score) && ` · Relevance score ${entry.score}`}</p>
            <p className="knowledge-full-text mt-2 text-sm">{entry.text}</p>
          </article>
        ))}
      </div>}
    </div>
  );
}

export default function RetrievalSimulator({ entries, onOpen }) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(null);
  const input = useRef(null);
  useEffect(() => () => inFlight.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    setError('');
    setResult(null);
    if (!question.trim() || question.length > MAX_QUESTION_LENGTH) {
      setError('Enter a question of up to 2,000 characters.');
      input.current.focus();
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    setBusy(true);
    try {
      const next = await analyzeRetrieval(question, { signal: controller.signal });
      if (!Array.isArray(next?.entries) || !Array.isArray(next.retrieved_kb_ids) || !Array.isArray(next.intents)
          || !['matched', 'no_match'].includes(next.status)) throw new Error('Unexpected retrieval response.');
      if (!controller.signal.aborted) setResult(next);
    } catch (failure) {
      if (!controller.signal.aborted && failure.status !== 401) {
        setError(failure.status === 503 ? 'Knowledge retrieval is unavailable. Check Knowledge Health and try again.' : failure.message);
      }
    } finally {
      inFlight.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="k-stack" aria-labelledby="retrieval-title">
      <div className="k-surface">
        <h2 id="retrieval-title" className="text-2xl font-semibold">Find the perfect context.</h2>
        <p className="mt-1 text-sm text-muted">Explore how Smart Strict selects the most relevant knowledge for every question.</p>
        <form className="mt-4" onSubmit={submit}>
          <label htmlFor="retrieval-question" className="block text-sm font-semibold">Question to analyze</label>
          <textarea ref={input} className="mt-1 block w-full" id="retrieval-question" rows={3} maxLength={MAX_QUESTION_LENGTH}
            value={question} disabled={busy} onChange={(event) => setQuestion(event.target.value)}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'retrieval-error' : undefined} />
          <div className="mt-3 flex items-center gap-3">
            <Button type="submit" disabled={busy}>{busy ? <LoadingSpinner label="" /> : <ScanSearch size={17} aria-hidden="true" />}
              {busy ? 'Analyzing retrieval…' : 'Analyze retrieval'}</Button>
            <span className="text-xs text-muted">{formatNumber(question.length)} / 2,000</span>
          </div>
          {error && <p role="alert" id="retrieval-error" className="mt-2 text-sm text-error">{error}</p>}
        </form>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Example retrieval questions">
          {EXAMPLES.map((example) => <button className="k-chip" type="button" key={example} disabled={busy}
            onClick={() => { setQuestion(example); setError(''); input.current.focus(); }}>{example}</button>)}
        </div>
      </div>
      {result && <RetrievalResult result={result} entries={entries} onOpen={onOpen} />}
    </section>
  );
}
