import { useEffect, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { getKnowledgeEntries } from '../../services/knowledgeService.js';
import { filterQuestions, groupOfficialQuestions, isNumber, MODES, MODE_NAMES, reviewLabel } from '../../utils/analyticsUtils.js';
import { formatLabel, formatMoney, formatNumber, formatSeconds, UNAVAILABLE } from '../../utils/formatters.js';

const REVIEW = { pass: 'Human-approved PASS', fail: 'Human-approved FAIL', pending: 'Pending review', missing: 'Missing response' };

export function ResponseMetadata({ fields }) {
  return (
    <dl className="lab-response-metrics">
      {fields.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value ?? UNAVAILABLE}</dd></div>
      ))}
    </dl>
  );
}

function RetrievedContext({ ids, entries, onOpen }) {
  if (!Array.isArray(ids)) return <p className="text-sm text-muted">Context IDs unavailable.</p>;
  if (!ids.length) return <p className="text-sm text-muted">No knowledge entries recorded for this response.</p>;
  return (
    <details className="lab-disclosure" onToggle={(event) => { if (event.currentTarget.open) onOpen(); }}>
      <summary><BookOpen size={15} aria-hidden="true" /> Retrieved context · {ids.length} IDs</summary>
      <p className="mt-2 text-xs text-muted">Context supplied to the chatbot. These entries do not verify which facts the answer used.</p>
      <ul className="mt-2 space-y-2">
        {ids.map((id) => {
          const entry = Object.hasOwn(entries, id) ? entries[id] : null;
          return (
            <li className="rounded-control bg-cream/65 px-3 py-2 text-sm" key={id}>
              <p className="font-semibold">{id}{entry?.topic ? ` · ${entry.topic}` : ''}</p>
              <p className="text-muted">{entry?.text ?? 'Entry text unavailable.'}</p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export function AnswerText({ answer }) {
  if (!answer) return <p className="lab-answer text-muted">No answer recorded.</p>;
  if (answer.length <= 440) return <p className="lab-answer">{answer}</p>;
  return (
    <details className="lab-answer group">
      <summary className="cursor-pointer">
        <span className="group-open:hidden">{answer.slice(0, 380)}… </span>
        <span className="text-coffee underline group-open:hidden">Read full response</span>
        <span className="hidden text-coffee underline group-open:inline">Collapse response</span>
      </summary>
      <p className="mt-2">{answer}</p>
    </details>
  );
}

export function AnswerCard({ row, mode, entries = {}, onOpen = () => {}, currency }) {
  const verdict = reviewLabel(row);
  return (
    <article className="lab-card lab-answer-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-semibold">{MODE_NAMES[mode]}</h3>
        <span className={`lab-pill ${verdict === 'pass' ? 'lab-pill-good' : verdict === 'fail' ? 'lab-pill-bad' : ''}`}>{REVIEW[verdict]}</span>
      </div>
      {row ? (
        <>
          <AnswerText answer={row.actual_answer} />
          <ResponseMetadata fields={[
            ['Input tokens', formatNumber(row.input_tokens)], ['Output tokens', formatNumber(row.output_tokens)],
            ['Total tokens', formatNumber(row.total_tokens)], ['Latency', formatSeconds(row.latency_s)],
            ['Estimated API cost', formatMoney(isNumber(row.estimated_api_cost_usd) ? row.estimated_api_cost_usd * currency.multiplier : null, currency.code, 6)],
            ['KB entries sent', formatNumber(row.kb_entries_sent)], ['Status', formatLabel(row.response_status)],
            ['Response source', formatLabel(row.response_source)],
            ['API requested', row.api_called === true ? 'Yes' : row.api_called === false ? 'No' : UNAVAILABLE],
          ]} />
          {row.error_code && <p className="text-sm text-error">Recorded error · {formatLabel(row.error_code)}</p>}
          {row.review_notes && <p className="text-sm text-coffee">Reviewer notes · {row.review_notes}</p>}
          {row.proposed_review && (
            <details className="lab-disclosure">
              <summary>Proposed {row.proposed_review.verdict} · awaiting human approval</summary>
              <p className="mt-2 text-sm">{row.proposed_review.notes}</p>
            </details>
          )}
          <RetrievedContext ids={row.retrieved_kb_ids} entries={entries} onOpen={onOpen} />
        </>
      ) : <p className="mt-3 text-sm text-muted">The saved run contains no attempt for this version.</p>}
    </article>
  );
}

export default function EvaluationExplorer({ detail, currency }) {
  const questions = groupOfficialQuestions(detail);
  const categoryOptions = [...new Set(questions.map((question) => question.category).filter(Boolean))].sort();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [review, setReview] = useState('');
  const [selected, setSelected] = useState('');
  const [loadKnowledge, setLoadKnowledge] = useState(false);
  const [knowledge, setKnowledge] = useState(null);
  const [knowledgeError, setKnowledgeError] = useState(false);
  const results = filterQuestions(questions, { search, category, review });
  const current = results.find((question) => question.id === selected) ?? results[0];

  useEffect(() => {
    if (!loadKnowledge) return;
    const controller = new AbortController();
    getKnowledgeEntries({ signal: controller.signal }).then((data) => {
      if (!Array.isArray(data.entries)) throw new Error('Invalid knowledge response');
      if (!controller.signal.aborted) setKnowledge(Object.fromEntries(data.entries.map((entry) => [entry.id, entry])));
    }).catch(() => {
      if (!controller.signal.aborted) setKnowledgeError(true);
    });
    return () => controller.abort();
  }, [loadKnowledge]);

  return (
    <section className="lab-stack" aria-labelledby="explorer-title">
      <div className="lab-card">
        <h2 id="explorer-title" className="text-2xl font-semibold">Explore the official questions</h2>
        <p className="mt-1 text-sm text-muted">Search the fixed set and compare the saved answers against the same rubric.</p>
        <div className="lab-filter mt-4">
          <label htmlFor="evaluation-search">Search questions
            <span className="relative block"><Search size={16} aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 text-muted" />
              <input id="evaluation-search" className="pl-9!" type="search" placeholder="Question ID or wording" value={search} onChange={(event) => setSearch(event.target.value)} />
            </span>
          </label>
          <label htmlFor="evaluation-category">Category
            <select id="evaluation-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categoryOptions.map((value) => <option key={value} value={value}>{formatLabel(value)}</option>)}
            </select>
          </label>
          <label htmlFor="evaluation-review">Review status · either version
            <select id="evaluation-review" value={review} onChange={(event) => setReview(event.target.value)}>
              <option value="">All review statuses</option>
              {Object.entries(REVIEW).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-4 mb-1 text-sm text-muted" aria-live="polite">{results.length} of {questions.length} questions shown</p>
        {results.length > 0 ? (
          <label className="block text-sm font-semibold" htmlFor="evaluation-question">Question to compare
            <select className="mt-1 block w-full" id="evaluation-question" value={current.id} onChange={(event) => setSelected(event.target.value)}>
              {results.map((question) => <option key={question.id} value={question.id}>{question.id} · {question.question}</option>)}
            </select>
          </label>
        ) : <p className="mt-2 text-sm">{questions.length ? 'No questions match these filters.' : 'The official question set is unavailable.'}</p>}
      </div>
      {current && (
        <div key={current.id} className="lab-stack">
          <section className="lab-rubric">
            <p className="eyebrow text-coffee">{current.id} · {formatLabel(current.category)}</p>
            <h3 className="my-2 text-xl font-semibold">{current.question}</h3>
            <p className="text-sm"><strong>Expected answer</strong> · {current.expected_answer ?? UNAVAILABLE}</p>
            {current.pass_criteria?.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                {current.pass_criteria.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
          {knowledgeError && <p className="text-sm text-muted">The knowledge API is unavailable. Showing context available in the saved results response.</p>}
          <div className="lab-two">
            {MODES.map((mode) => <AnswerCard key={mode} row={current[mode]} mode={mode} currency={currency}
              entries={knowledge ?? detail.knowledge_entries ?? {}} onOpen={() => setLoadKnowledge(true)} />)}
          </div>
        </div>
      )}
    </section>
  );
}
