import { BookOpen, CircleCheck, CircleHelp, CircleX, Download, Layers3, ListChecks, RefreshCw, ScrollText } from 'lucide-react';
import Button from '../common/Button.jsx';
import { downloadFile } from '../../utils/download.js';
import { knowledgeExport } from '../../utils/knowledgeUtils.js';
import { formatLabel, formatPercent } from '../../utils/formatters.js';

export function KnowledgeHero({ data, loading, refresh }) {
  return (
    <header className="k-hero">
      <div>
        <p className="eyebrow text-coffee">The knowledge behind the cup</p>
        <h1 className="mt-2 font-semibold tracking-tight">Good coffee starts<br /><em>with good knowledge.</em></h1>
        <p className="mt-2 text-sm text-muted sm:text-base">Explore the information that powers every Brew Buddy conversation.</p>
        <div className="mt-4 flex flex-wrap items-start gap-2">
          <details className="k-export">
            <summary><Download size={16} aria-hidden="true" /> Export knowledge</summary>
            <div>
              <button type="button" disabled={!data} onClick={() => downloadFile(knowledgeExport(data.entries, 'json'))}>Download JSON</button>
              <button type="button" disabled={!data} onClick={() => downloadFile(knowledgeExport(data.entries, 'csv'))}>Download CSV</button>
            </div>
          </details>
          <Button variant="secondary" disabled={loading} onClick={refresh}><RefreshCw size={15} aria-hidden="true" /> Refresh library</Button>
        </div>
      </div>
      <svg className="k-hero-art" viewBox="0 0 250 175" aria-hidden="true">
        <circle cx="126" cy="87" r="77" fill="var(--color-caramel)" opacity=".15" />
        <circle cx="126" cy="87" r="66" fill="none" stroke="var(--color-coffee)" opacity=".22" />
        <path d="M55 72c26-4 53 2 71 15 18-13 45-19 71-15v60c-24-5-51-2-71 9-20-11-47-14-71-9Z" fill="var(--color-vanilla)" stroke="var(--color-coffee)" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M126 87v54m-57-51c16 0 29 3 43 9m-43 6c16 0 29 3 43 9m29-15c13-6 27-9 42-9m-42 24c13-6 27-9 42-9" fill="none" stroke="var(--color-caramel)" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="127" cy="67" rx="35" ry="5" fill="var(--color-caramel)" opacity=".45" />
        <path d="M101 45h49c-3 18-13 22-25 22s-21-5-24-22Zm49 4c15-3 17 9 0 11" fill="var(--color-cream)" stroke="var(--color-coffee)" strokeWidth="2" strokeLinecap="round" />
        <path d="M121 35c-5-5 5-7 1-12m13 12c-6-5 4-8 1-13" fill="none" stroke="var(--color-coffee)" strokeWidth="1.7" strokeLinecap="round" opacity=".75" />
      </svg>
    </header>
  );
}

export function KnowledgeOverview({ entries, topics, provenance }) {
  const origin = entries.map(({ id }) => provenance[id]);
  const known = entries.length > 0 && origin.every((value) => ['original', 'additional'].includes(value));
  const stats = [
    [BookOpen, 'Total knowledge entries', entries.length],
    ...(known ? [
      [ScrollText, 'Original assignment entries', origin.filter((value) => value === 'original').length],
      [ListChecks, 'Additional knowledge entries', origin.filter((value) => value === 'additional').length],
    ] : []),
    [Layers3, 'Unique knowledge topics', topics.length],
  ];
  return (
    <section aria-label="Knowledge overview">
      <div className="k-stats">
        {stats.map(([Icon, label, value]) => (
          <div className="k-surface k-stat" key={label}>
            <span className="k-icon"><Icon size={17} aria-hidden="true" /></span>
            <p className="font-display text-3xl">{value}</p>
            <p className="text-xs font-semibold text-muted">{label}</p>
          </div>
        ))}
      </div>
      {!known && entries.length > 0 && <p className="mt-2 text-xs text-muted">The provenance breakdown is unavailable because some entries could not be verified.</p>}
    </section>
  );
}

const HEALTH_CHECKS = {
  json_structure: 'JSON array of entry objects', required_fields: 'Required ID, topic and text fields',
  unique_ids: 'Unique, non-empty entry IDs', nonempty_topics: 'Non-empty topic values', nonempty_text: 'Non-empty text values',
  nonempty_values: 'All field values are non-empty strings', expected_ids: 'Expected count and ID range',
  original_entries: 'Original assignment entries match the PDF fingerprints',
  evaluation_references: 'Official evaluation questions and knowledge references',
};

export function KnowledgeHealth({ health, loading, error, entries, topics }) {
  const state = { passed: 'Validation passed', failed: 'Validation failed', unavailable: 'Validation unavailable' }[health?.status];
  return (
    <section className="k-stack" aria-labelledby="knowledge-health-title">
      <div className="k-surface">
        <h2 id="knowledge-health-title" className="text-2xl font-semibold">A healthy knowledge base makes a better brew.</h2>
        <p className="mt-1 text-sm text-muted">Validation checks the saved file and official references without changing either.</p>
        <p className="mt-3 font-semibold" role="status">{loading ? 'Checking saved knowledge…' : state ?? 'Validation unavailable'}</p>
        {error && <p className="mt-2 text-sm text-error">{error}</p>}
        {!loading && (
          <ul className="k-checks mt-2">
            {Object.entries(HEALTH_CHECKS).map(([id, label]) => {
              const passed = health?.checks?.[id];
              const Icon = passed === true ? CircleCheck : passed === false ? CircleX : CircleHelp;
              return (
                <li key={id}>
                  <span>{label}</span>
                  <span className={`flex items-center gap-1.5 font-semibold ${passed === true ? 'text-success' : passed === false ? 'text-error' : 'text-muted'}`}>
                    <Icon size={15} aria-hidden="true" /> {passed === true ? 'Passed' : passed === false ? 'Failed' : 'Unavailable'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <figure className="k-surface">
        <figcaption>
          <h3 className="text-xl font-semibold">Knowledge by topic</h3>
          <p className="mt-1 text-sm text-muted">Share of saved entries in each topic.</p>
        </figcaption>
        {entries.length ? (
          <ul className="k-distribution mt-3">
            {topics.map(({ topic, count }) => {
              const percentage = count / entries.length * 100;
              return (
                <li key={topic}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="capitalize">{formatLabel(topic)}</span><span>{count} · {formatPercent(percentage)}</span>
                  </div>
                  <div className="k-bar" aria-hidden="true"><span style={{ width: `${percentage}%` }} /></div>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-3 text-sm text-muted">No entries available for a distribution.</p>}
      </figure>
    </section>
  );
}
