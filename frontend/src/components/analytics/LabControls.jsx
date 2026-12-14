import { Download, RefreshCw } from 'lucide-react';
import Button from '../common/Button.jsx';
import WorkspaceTabs from '../common/WorkspaceTabs.jsx';
import { buildExport } from '../../utils/analyticsExport.js';
import { getCurrency } from '../../utils/analyticsUtils.js';
import { formatDate, formatMoney } from '../../utils/formatters.js';
import { downloadFile } from '../../utils/download.js';

const TABS = [
  ['overview', 'Overview'], ['explorer', 'Evaluation Explorer'],
  ['playground', 'Playground Analytics'], ['hybrid', 'Hybrid Analysis'],
];

export function PerformanceTabs({ active, onSelect }) {
  return <WorkspaceTabs tabs={TABS} active={active} onSelect={onSelect} label="Performance Lab views" className="lab-tabs" />;
}

export function PerformanceHero({ summary, detail, refreshing, onRefresh }) {
  const canExport = summary?.status !== 'pending' && Boolean(summary?.run_id);
  return (
    <header className="lab-hero">
      <div className="relative z-1">
        <p className="eyebrow text-coffee">The science behind the brew</p>
        <h1 className="mt-3 font-semibold tracking-tight">Smarter answers.<br /><em>Fewer tokens.</em></h1>
        <p className="mt-3 text-sm text-muted sm:text-base">Every token matters. Every answer counts.</p>
        <div className="mt-5 flex flex-wrap items-start gap-2">
          {canExport ? (
            <details className="lab-export">
              <summary><Download size={16} aria-hidden="true" /> Export Results</summary>
              <div className="lab-export-menu">
                <button type="button" onClick={() => downloadFile(buildExport('comparison', summary, detail))}>Official comparison CSV</button>
                <button disabled={!detail} type="button" onClick={() => downloadFile(buildExport('detail', summary, detail))}>Detailed evaluation CSV</button>
                <button type="button" onClick={() => downloadFile(buildExport('summary', summary, detail))}>Evaluation summary JSON</button>
              </div>
            </details>
          ) : <Button disabled><Download size={16} aria-hidden="true" /> Export Results</Button>}
          <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
            <RefreshCw size={15} aria-hidden="true" className={refreshing ? 'motion-safe:animate-spin' : ''} />
            {refreshing ? 'Refreshing…' : 'Refresh saved results'}
          </Button>
        </div>
      </div>
      <svg className="lab-hero-art" viewBox="0 0 290 210" aria-hidden="true">
        <circle cx="145" cy="105" r="96" fill="var(--color-caramel)" opacity=".13" />
        <circle cx="145" cy="105" r="82" fill="none" stroke="var(--color-coffee)" opacity=".18" />
        <path d="M77 153h138m-138 0V55m0 68h138M77 91h138M77 60h138" stroke="var(--color-coffee)" strokeWidth="1" opacity=".28" />
        <path d="M98 149v-32h18v32zm39 0v-48h18v48zm39 0V78h18v71z" fill="var(--color-caramel)" opacity=".72" />
        <path d="m98 105 36-24 32 9 34-34" fill="none" stroke="var(--color-coffee)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="var(--color-cream)" stroke="var(--color-coffee)" strokeWidth="2">
          <circle cx="98" cy="105" r="4" /><circle cx="134" cy="81" r="4" /><circle cx="166" cy="90" r="4" /><circle cx="200" cy="56" r="5" />
        </g>
        <path d="M111 170h68m-53 8h38" stroke="var(--color-coffee)" opacity=".35" strokeLinecap="round" />
      </svg>
    </header>
  );
}

function SourceLink({ url, children }) {
  return /^https?:\/\//i.test(url ?? '') ? <a className="underline break-words" href={url} target="_blank" rel="noreferrer">{children}</a> : null;
}

export function MethodologyPanel({ summary }) {
  const pricing = summary.pricing;
  const exchange = summary.exchange_rate;
  return (
    <details className="lab-card lab-disclosure">
      <summary className="font-display text-xl">How we measure performance.</summary>
      <div className="lab-two mt-4 text-sm text-muted">
        <div className="space-y-3">
          <p><strong className="text-espresso">Context and tokens.</strong> Baseline sends the full knowledge base. Smart Strict uses keyword retrieval because the corpus is small, and selects up to three relevant entries. Input tokens measure the prompt and context. Output tokens measure provider-reported completion usage, including reported reasoning.</p>
          <p><strong className="text-espresso">Elapsed time.</strong> Both versions time each entire chatbot call. Overall run metrics count elapsed time for failures; matched comparisons use questions with measured usage from both versions.</p>
          <p><strong className="text-espresso">Human review.</strong> Both official versions answer the same 15 questions. Reviewers check required facts, safety, uncertainty, and support behavior. Hybrid uses its own questions to assess general guidance and multi-source answers.</p>
        </div>
        <div className="space-y-3">
          <p><strong className="text-espresso">Estimated cost.</strong> Input and output tokens are each divided by one million, then multiplied by their respective rates and added. Average cost per question × 1,000 gives the comparison estimate.</p>
          {pricing ? <>
            <p>{pricing.model ?? summary.model} · {pricing.currency ?? 'Currency unavailable'} · verified {formatDate(pricing.verified_on)}<br />
              Input {formatMoney(pricing.input_per_million, pricing.currency ?? 'USD')} and output {formatMoney(pricing.output_per_million, pricing.currency ?? 'USD')} per million tokens.</p>
            <p>{pricing.assumption} <SourceLink url={pricing.source_url}>Provider pricing source</SourceLink></p>
          </> : <p>Saved pricing is unavailable.</p>}
          {getCurrency(summary).code === 'INR'
            ? <p>₹{new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 }).format(exchange.usd_to_inr)} per US dollar · {formatDate(exchange.date)} · <SourceLink url={exchange.source_url}>{exchange.source}</SourceLink></p>
            : <p>Verified exchange-rate provenance is unavailable. Cost estimates use USD.</p>}
        </div>
      </div>
    </details>
  );
}
