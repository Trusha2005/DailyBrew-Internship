import { useEffect, useRef, useState } from 'react';
import { BookOpen, Coffee, CupSoda, HeartPulse, LayoutGrid, List, Package, Search, Tag, Truck, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import { browseEntries, ORIGINS } from '../../utils/knowledgeUtils.js';
import { formatLabel } from '../../utils/formatters.js';

const topicIcons = {
  brewing: Coffee, preparation: CupSoda, storage: Package, caffeine: Coffee,
  'health-safety': HeartPulse, orders: Package, products: Package, offers: Tag, shipping: Truck,
};

export function TopicIcon({ topic, size = 19 }) {
  const Icon = topicIcons[topic] ?? BookOpen;
  return <Icon size={size} aria-hidden="true" />;
}

export function EntryDialog({ entry, origin, onClose }) {
  const dialog = useRef(null);
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(entry.text);
      setCopyStatus('Entry text copied.');
    } catch {
      setCopyStatus('Could not copy automatically. You can select the entry text to copy it.');
    }
  }

  return (
    <dialog ref={dialog} className="knowledge-dialog" onClose={onClose} aria-labelledby="entry-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-coffee">{entry.id}</p>
          <h2 className="mt-1 text-3xl font-semibold capitalize" id="entry-title">{formatLabel(entry.topic)}</h2>
        </div>
        <button type="button" autoFocus className="knowledge-icon-button" aria-label="Close knowledge entry"
          onClick={() => dialog.current.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      {origin && <p className="k-origin mt-3">{ORIGINS[origin]}</p>}
      <p className="knowledge-full-text my-5">{entry.text}</p>
      <Button onClick={copy}>Copy entry text</Button>
      <p className="mt-2 text-sm text-coffee" role="status">{copyStatus}</p>
    </dialog>
  );
}

export default function KnowledgeExplorer({ entries, provenance, topics, onOpen }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('id');
  const [view, setView] = useState('grid');
  const searchInput = useRef(null);
  const visible = browseEntries(entries, { search, topic: category, sort });
  const categories = [{ topic: '', count: entries.length }, ...topics];
  return (
    <section aria-labelledby="knowledge-explorer-title">
      <div className="k-surface">
        <h2 id="knowledge-explorer-title" className="text-2xl font-semibold">Explore the knowledge base</h2>
        <label htmlFor="knowledge-search" className="sr-only">Search knowledge by topic, keyword or ID</label>
        <div className="k-search mt-4">
          <Search size={18} aria-hidden="true" />
          <input ref={searchInput} id="knowledge-search" type="search" value={search}
            placeholder="Search knowledge by topic, keyword or ID..." onChange={(event) => setSearch(event.target.value)} />
          {search && <button type="button" className="knowledge-icon-button" aria-label="Clear knowledge search"
            onClick={() => { setSearch(''); searchInput.current.focus(); }}><X size={17} aria-hidden="true" /></button>}
        </div>
        <div className="k-filters mt-3" aria-label="Filter by topic" role="group">
          {categories.map(({ topic, count }) => (
            <button type="button" key={topic} className="k-chip capitalize" aria-pressed={topic === category}
              onClick={() => setCategory(topic)}>{topic ? formatLabel(topic) : 'All'} <span>{count}</span></button>
          ))}
        </div>
      </div>
      <div className="k-toolbar">
        <p className="text-sm text-muted" role="status">{visible.length} of {entries.length} entries shown</p>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="knowledge-sort" className="text-xs font-semibold">Sort by</label>
          <select id="knowledge-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="id">Entry ID</option><option value="topic">Topic</option>
          </select>
          <div className="k-view-choice" role="group" aria-label="Display mode">
            <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={16} aria-hidden="true" /></button>
            <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={18} aria-hidden="true" /></button>
          </div>
        </div>
      </div>
      {!visible.length && <p className="k-surface text-sm text-muted">{entries.length ? 'No entries match your search and topic.' : 'The knowledge base is empty.'}</p>}
      {Boolean(visible.length) && (view === 'grid' ? (
        <div className="k-grid">
          {visible.map((entry) => (
            <article key={entry.id} className="k-surface k-card">
              <div className="flex items-center justify-between gap-2">
                <span className="k-icon"><TopicIcon topic={entry.topic} /></span>
                <span className="eyebrow text-coffee">{entry.id}</span>
              </div>
              <h3 className="mt-3 text-xl font-semibold capitalize">{formatLabel(entry.topic)}</h3>
              <p className="k-preview mt-2 text-sm text-muted">{entry.text}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                {provenance[entry.id] && <span className="k-origin">{ORIGINS[provenance[entry.id]]}</span>}
                <button type="button" className="k-link" onClick={() => onOpen(entry)} aria-label={`View full entry ${entry.id}`}>View full entry</button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="k-surface k-table-scroll" tabIndex={0} role="region" aria-label="Scrollable knowledge entry table">
          <table className="k-table">
            <thead><tr><th scope="col">Entry ID</th><th scope="col">Topic</th><th scope="col">Knowledge preview</th><th scope="col">View details</th></tr></thead>
            <tbody>{visible.map((entry) => (
              <tr key={entry.id}>
                <th scope="row">{entry.id}</th><td className="capitalize">{formatLabel(entry.topic)}</td><td><p className="k-preview">{entry.text}</p></td>
                <td><button type="button" className="k-link" onClick={() => onOpen(entry)} aria-label={`View details for ${entry.id}`}>View details</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
