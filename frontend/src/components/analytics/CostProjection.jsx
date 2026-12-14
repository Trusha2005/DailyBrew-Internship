import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { MAX_VOLUME, MIN_VOLUME, projectCost, validVolume } from '../../utils/analyticsUtils.js';
import { formatMoney, formatNumber, formatPercent } from '../../utils/formatters.js';
import ComparisonChart from './ComparisonChart.jsx';

const QUICK_VOLUMES = [1000, 10_000, 50_000, 100_000];

export default function CostProjection({ baselineCost, strictCost, currency, sample }) {
  const [volume, setVolume] = useState('10000');
  const available = Number.isFinite(baselineCost) && Number.isFinite(strictCost);
  const valid = validVolume(volume);
  const estimate = projectCost(baselineCost, strictCost, volume);
  const money = (value) => formatMoney(value, currency);
  return (
    <section className="lab-card lab-calculator" aria-labelledby="cost-projection">
      <div className="flex items-center gap-2 text-coffee"><Calculator size={17} aria-hidden="true" />
        <h2 id="cost-projection" className="text-2xl font-semibold text-espresso">Brew your savings.</h2>
      </div>
      <p className="mt-1 text-sm text-muted">Small optimizations. Bigger possibilities.</p>
      {!available && <p className="mt-3 text-sm text-warning">Both measured cost estimates are needed to calculate a projection.</p>}
      <div className="lab-two mt-5">
        <div className="min-w-0">
          <fieldset disabled={!available} className="min-w-0">
            <label htmlFor="monthly-volume" className="block text-sm font-semibold">Monthly questions</label>
            <input id="monthly-volume" className="mt-2 w-full max-w-48" type="number" inputMode="numeric"
              min={MIN_VOLUME} max={MAX_VOLUME} step="1" value={volume}
              aria-invalid={!valid} aria-describedby={!valid ? 'volume-error' : undefined}
              onChange={(event) => setVolume(event.target.value)} />
            {!valid && <p id="volume-error" className="mt-1 text-sm text-error">Enter a whole number from 1,000 to 100,000.</p>}
            <label className="sr-only" htmlFor="volume-range">Monthly question volume slider</label>
            <input id="volume-range" className="mt-4 block w-full accent-coffee" type="range"
              min={MIN_VOLUME} max={MAX_VOLUME} step="1" value={valid ? volume : MIN_VOLUME}
              onChange={(event) => setVolume(event.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_VOLUMES.map((value) => (
                <button key={value} className="lab-chip" type="button" aria-pressed={Number(volume) === value}
                  onClick={() => setVolume(String(value))}>{formatNumber(value)}</button>
              ))}
            </div>
          </fieldset>
          {estimate && (
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm" aria-live="polite">
              <div className="lab-value"><dt>Monthly savings</dt><dd>{money(estimate.monthly)}</dd></div>
              <div className="lab-value"><dt>Annual savings</dt><dd>{money(estimate.annual)}</dd></div>
              <div className="lab-value"><dt>Savings percentage</dt><dd>{formatPercent(estimate.percentage)}</dd></div>
            </dl>
          )}
          <p className="mt-4 text-xs text-muted">Based on {sample.toLowerCase()}. Projections assume a similar mix of questions, token usage, and model pricing.</p>
        </div>
        {estimate && <ComparisonChart title="Estimated monthly cost" caption="Projected from saved evaluation usage."
          data={[{ short: 'Monthly cost', baseline: estimate.baseline, strict: estimate.strict }]} format={money} />}
      </div>
    </section>
  );
}
