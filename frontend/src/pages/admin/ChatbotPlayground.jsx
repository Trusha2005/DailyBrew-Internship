import { useEffect, useRef, useState } from 'react';
import WorkspaceTabs from '../../components/common/WorkspaceTabs.jsx';
import { ExperimentControls, PlaygroundHero } from '../../components/playground/ExperimentControls.jsx';
import ExperimentHistory from '../../components/playground/ExperimentHistory.jsx';
import { ModeComparison, SingleResponse } from '../../components/playground/ExperimentResponse.jsx';
import { usePlayground } from '../../context/PlaygroundContext.jsx';
import { getKnowledgeEntries } from '../../services/knowledgeService.js';
import { isSuccess, PLAYGROUND_MODES } from '../../utils/playgroundUtils.js';
import '../../styles/playground.css';

const TABS = [['single', 'Single Mode Testing'], ['compare', 'Compare Modes'], ['history', 'Experiment History']];

function useKnowledgeDetails() {
  const [state, setState] = useState({});
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  async function load() {
    if (state.entries || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ loading: true });
    try {
      const data = await getKnowledgeEntries({ signal: controller.signal });
      if (!controller.signal.aborted) setState({ entries: new Map(data.entries.map((item) => [item.id, item])) });
    } catch {
      if (!controller.signal.aborted) setState({ error: true });
    } finally {
      request.current = null;
    }
  }

  return { ...state, load };
}

export default function ChatbotPlayground() {
  const [active, setActive] = useState('single');
  const { experiments, running, run, clear, cancel } = usePlayground();
  const knowledge = useKnowledgeDetails();
  useEffect(() => cancel, [cancel]);
  const latestSingle = experiments.find((item) => item.kind === 'single');
  const lastSuccess = experiments.find((item) => item.kind === 'single' && isSuccess(item.results[0]));
  const latestCompare = experiments.find((item) => item.kind === 'compare');

  function response(experiment) {
    const result = experiment?.results[0];
    return result && <SingleResponse key={experiment.id} result={result} question={experiment.question} knowledge={knowledge} rerun={{
      disabled: running, action: () => run(experiment.question, [result.mode], 'single'),
    }} />;
  }

  return (
    <div className="playground pg-stack">
      <PlaygroundHero />
      <WorkspaceTabs tabs={TABS} active={active} onSelect={setActive} label="Playground views" className="pg-tabs" prefix="pg-" />
      <section id="pg-panel-single" role="tabpanel" aria-labelledby="pg-tab-single" tabIndex={0} hidden={active !== 'single'}>
        <div className="pg-stack">
          <ExperimentControls running={running} onRun={run} />
          {latestSingle && !latestSingle.finished && <p className="pg-surface text-sm" role="status">Running {PLAYGROUND_MODES[latestSingle.modes[0]].name}…</p>}
          {response(latestSingle)}
          {lastSuccess && lastSuccess.id !== latestSingle?.id && (
            <section aria-label="Last successful response">
              <h2 className="mb-2 text-xl font-semibold">Last successful response</h2>
              {response(lastSuccess)}
            </section>
          )}
        </div>
      </section>
      <section id="pg-panel-compare" role="tabpanel" aria-labelledby="pg-tab-compare" tabIndex={0} hidden={active !== 'compare'}>
        <div className="pg-stack">
          <ExperimentControls compare running={running} onRun={run} />
          {latestCompare && <ModeComparison experiment={latestCompare} knowledge={knowledge} />}
        </div>
      </section>
      <section id="pg-panel-history" role="tabpanel" aria-labelledby="pg-tab-history" tabIndex={0} hidden={active !== 'history'}>
        <ExperimentHistory experiments={experiments} running={running} clear={clear} knowledge={knowledge} />
      </section>
    </div>
  );
}
