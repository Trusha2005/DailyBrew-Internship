import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '../../utils/formatters.js';
import { isNumber } from '../../utils/analyticsUtils.js';

export const SERIES = [
  { key: 'baseline', name: 'Baseline', color: 'var(--color-coffee)' },
  { key: 'strict', name: 'Smart Strict', color: 'var(--color-sage)' },
];

function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-control border border-border bg-vanilla px-3 py-2 text-sm shadow-surface">
      <p className="font-bold text-espresso">{label}</p>
      {payload.map(({ dataKey, name, value }) => <p key={dataKey}>{name} · {format(value)}</p>)}
    </div>
  );
}

export default function ComparisonChart({
  title, caption, data, format = formatNumber, axis = format, integer = false, scale,
}) {
  const hasValues = data.some((row) => SERIES.some(({ key }) => isNumber(row[key])));
  return (
    <figure className="lab-card min-w-0">
      <figcaption>
        <h3 className="text-xl font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted">{caption}</p>
      </figcaption>
      {hasValues ? (
        <>
          <div className="mt-4 h-51 min-w-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data} margin={{ left: 0, right: 4, top: 5, bottom: 0 }} barGap={4} accessibilityLayer={false}>
                <CartesianGrid stroke="var(--color-border)" vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="short" tick={{ fill: 'var(--color-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis width={47} tickCount={5} tickFormatter={axis} domain={scale} allowDecimals={!integer}
                  tick={{ fill: 'var(--color-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--color-cream)' }} content={<ChartTooltip format={format} />} />
                {SERIES.map(({ key, name, color }) => (
                  <Bar key={key} dataKey={key} name={name} fill={color} maxBarSize={35} radius={[5, 5, 0, 0]} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-coffee" aria-hidden="true">
            {SERIES.map(({ key, name, color }) => (
              <span className="inline-flex items-center gap-1.5" key={key}>
                <span className="size-2 rounded-full" style={{ backgroundColor: color }} />{name}
              </span>
            ))}
          </div>
          <dl className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted">
            {data.map((row) => (
              <div key={row.short} className="flex flex-wrap items-baseline gap-x-2">
                <dt className="font-semibold text-espresso">{row.label ?? row.short}</dt>
                <dd>Baseline {format(row.baseline)} · Smart Strict {format(row.strict)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p className="mt-4 rounded-control bg-cream p-3 text-sm text-coffee">No measured values available.</p>}
    </figure>
  );
}
