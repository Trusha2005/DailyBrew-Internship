import { useEffect, useState } from 'react';
import { getEvaluationResults, getEvaluationSummary, getHybridEvaluation } from '../../services/analyticsService.js';
import { getCurrency, validateAnalytics } from '../../utils/analyticsUtils.js';
import { HybridAnalysis, PlaygroundAnalytics } from '../../components/analytics/AdditionalAnalysis.jsx';
import EvaluationExplorer from '../../components/analytics/EvaluationExplorer.jsx';
import { MethodologyPanel, PerformanceHero, PerformanceTabs } from '../../components/analytics/LabControls.jsx';
import PerformanceOverview from '../../components/analytics/PerformanceOverview.jsx';
import '../../styles/performance.css';

const READERS = {
  summary: [getEvaluationSummary, 'official', false],
  detail: [getEvaluationResults, 'official', true],
  hybrid: [getHybridEvaluation, 'hybrid', true],
};

function LoadingEvaluation() {
  return (
    <div className="lab-stack" role="status">
      <span className="sr-only">Loading saved evaluation results</span>
      <div className="lab-kpis" aria-hidden="true">
        {[1, 2, 3, 4].map((key) => <div className="lab-skeleton motion-safe:animate-pulse" key={key} />)}
      </div>
      <div className="lab-skeleton h-65 motion-safe:animate-pulse" aria-hidden="true" />
    </div>
  );
}

function MissingData({ message }) {
  return <p className="lab-card text-sm text-warning" role="status">{message ?? 'Saved evaluation data is unavailable. Use Refresh saved results to try again.'}</p>;
}

export default function PerformanceLab() {
  const [active, setActive] = useState('overview');
  const [revision, setRevision] = useState(0);
  const [reports, setReports] = useState({});
  const refreshing = !Object.keys(READERS).every((key) => reports[key]);

  useEffect(() => {
    const controller = new AbortController();
    for (const [key, [read, suite, detailed]] of Object.entries(READERS)) {
      read({ signal: controller.signal }).then((payload) => {
        const data = validateAnalytics(payload, suite, detailed);
        if (!controller.signal.aborted) setReports((state) => ({ ...state, [key]: { data } }));
      }).catch((error) => {
        if (!controller.signal.aborted) setReports((state) => ({ ...state, [key]: { error: error.message } }));
      });
    }
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setReports({});
    setRevision((value) => value + 1);
  }

  const detail = reports.detail?.data;
  // A detailed response contains its own summary, keeping exports and comparisons on one run.
  const summary = detail ?? reports.summary?.data;
  const hybrid = reports.hybrid?.data;
  const officialLoading = !reports.summary || !reports.detail;
  const views = {
    overview: summary ? <PerformanceOverview summary={summary} />
      : officialLoading ? <LoadingEvaluation /> : <MissingData message={reports.summary?.error ?? reports.detail?.error} />,
    explorer: detail ? <EvaluationExplorer detail={detail} currency={getCurrency(detail)} />
      : !reports.detail ? <LoadingEvaluation /> : <MissingData message={reports.detail.error} />,
    playground: <PlaygroundAnalytics />,
    hybrid: hybrid ? <HybridAnalysis data={hybrid} />
      : !reports.hybrid ? <LoadingEvaluation /> : <MissingData message={reports.hybrid.error} />,
  };

  return (
    <div className="performance-lab">
      <PerformanceHero summary={summary} detail={detail} refreshing={refreshing} onRefresh={refresh} />
      <PerformanceTabs active={active} onSelect={setActive} />
      {Object.entries(views).map(([id, content]) => (
        <section key={id} hidden={id !== active} id={`panel-${id}`} role="tabpanel"
          aria-labelledby={`tab-${id}`} tabIndex={0}>
          {id === active && content}
        </section>
      ))}
      {summary && <MethodologyPanel summary={summary} />}
    </div>
  );
}
