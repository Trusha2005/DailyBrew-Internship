import { useEffect, useState } from 'react';
import WorkspaceTabs from '../../components/common/WorkspaceTabs.jsx';
import KnowledgeExplorer, { EntryDialog } from '../../components/knowledge/KnowledgeExplorer.jsx';
import { KnowledgeHealth, KnowledgeHero, KnowledgeOverview } from '../../components/knowledge/KnowledgeSummary.jsx';
import RetrievalSimulator from '../../components/knowledge/RetrievalSimulator.jsx';
import { getKnowledgeEntries, getKnowledgeHealth } from '../../services/knowledgeService.js';
import { entryTopics, readKnowledge } from '../../utils/knowledgeUtils.js';
import '../../styles/knowledge.css';

const TABS = [['explorer', 'Knowledge Explorer'], ['retrieval', 'Retrieval Simulator'], ['health', 'Knowledge Health']];

export default function KnowledgeLibrary() {
  const [active, setActive] = useState('explorer');
  const [version, setVersion] = useState(0);
  const [library, setLibrary] = useState({});
  const [validation, setValidation] = useState({});
  const [entry, setEntry] = useState(null);
  const { data, error } = library;
  const loading = !data && !error;
  const entries = data?.entries ?? [];
  const provenance = data?.provenance ?? {};
  const topics = entryTopics(entries);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getKnowledgeEntries({ signal }).then((value) => {
      const result = readKnowledge(value);
      if (!signal.aborted) setLibrary({ data: result });
    }).catch((failure) => {
      if (!signal.aborted) setLibrary({ error: failure.status === 503
        ? 'The knowledge file could not be loaded. Open Knowledge Health for validation details.' : failure.message });
    });
    getKnowledgeHealth({ signal }).then((result) => {
      if (!['passed', 'failed', 'unavailable'].includes(result?.status) || !result.checks) {
        throw new Error('The backend returned invalid knowledge validation data.');
      }
      if (!signal.aborted) setValidation({ data: result });
    }).catch((failure) => {
      if (!signal.aborted) setValidation({ error: failure.message });
    });
    return () => controller.abort();
  }, [version]);

  function refresh() {
    setLibrary({});
    setValidation({});
    setVersion((value) => value + 1);
  }

  return (
    <div className="knowledge-library k-stack">
      <KnowledgeHero data={data} loading={loading} refresh={refresh} />
      {data && <KnowledgeOverview entries={entries} topics={topics} provenance={provenance} />}
      <WorkspaceTabs tabs={TABS} active={active} onSelect={setActive} label="Knowledge Library views" className="k-tabs" prefix="knowledge-" />
      {TABS.map(([id]) => (
        <section key={id} id={`knowledge-panel-${id}`} role="tabpanel" aria-labelledby={`knowledge-tab-${id}`}
          tabIndex={0} hidden={active !== id}>
          {id === 'health' ? (
            <KnowledgeHealth health={validation.data} error={validation.error} loading={!validation.data && !validation.error}
              entries={entries} topics={topics} />
          ) : loading ? (
            <div className="k-grid" role="status">
              <span className="sr-only">Loading saved knowledge</span>
              {[1, 2, 3].map((key) => <div key={key} className="k-skeleton motion-safe:animate-pulse" aria-hidden="true" />)}
            </div>
          ) : error ? <p className="k-surface text-sm text-error" role="alert">{error}</p> : id === 'explorer' ? (
            <KnowledgeExplorer entries={entries} topics={topics} provenance={provenance} onOpen={setEntry} />
          ) : <RetrievalSimulator key={version} entries={entries} onOpen={setEntry} />}
        </section>
      ))}
      {entry && <EntryDialog key={entry.id} entry={entry} origin={provenance[entry.id]} onClose={() => setEntry(null)} />}
    </div>
  );
}
