import { ChartNoAxesCombined, CircleCheck, IndianRupee, Package, PackageCheck, RotateCcw, Truck, Users } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCount, formatRupees, statuses, statusLabels } from '../../utils/orderUtils.js';

const metrics = [
  ['total_orders', 'Total Orders', 'Orders on record', PackageCheck],
  ['total_customers', 'Total Customers', 'Unique customer records', Users],
  ['delivered', 'Delivered Orders', 'Marked as delivered', CircleCheck],
  ['shipped', 'Shipped Orders', 'Dispatched to customers', Truck],
  ['packed', 'Packed Orders', 'Awaiting dispatch', Package],
  ['returned', 'Returned Orders', 'Marked as returned', RotateCcw],
  ['total_order_value', 'Total Order Value', 'Includes all order statuses', IndianRupee],
  ['average_order_value', 'Average Order Value', 'Per recorded order', ChartNoAxesCombined],
];

export default function OrderOverview({ summary }) {
  const distribution = statuses.map((status) => ({ status, label: statusLabels[status], count: summary[status] }));
  return (
    <section aria-labelledby="order-overview-title">
      <h2 id="order-overview-title" className="orders-section-title mb-3">At a glance</h2>
      <div className="orders-overview">
        <dl className="orders-kpis">
          {metrics.map(([key, label, support, Icon]) => (
            <div className="orders-surface orders-kpi" key={key}>
              <dt className="flex items-start gap-2"><Icon size={16} className="mt-0.5 shrink-0 text-coffee" aria-hidden="true" />{label}</dt>
              <dd className="orders-kpi-value">{key.endsWith('_value') ? formatRupees(summary[key]) : formatCount(summary[key])}</dd>
              <dd className="text-xs text-muted">{support}</dd>
            </div>
          ))}
        </dl>
        <div className="orders-surface orders-distribution">
          <h3 className="text-xl font-semibold">Order distribution</h3>
          {summary.total_orders ? <>
            <div className="orders-chart" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 260, height: 126 }}>
                <BarChart data={distribution} layout="vertical" margin={{ left: 0, top: 4, bottom: 1, right: 5 }} accessibilityLayer={false}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" hide />
                  <Tooltip cursor={{ fill: 'var(--color-cream)' }} formatter={(value) => [formatCount(value), 'Orders']} />
                  <Bar dataKey="count" barSize={12} radius={[0, 5, 5, 0]} isAnimationActive={false}>
                    {distribution.map(({ status }) => <Cell key={status} fill={'var(--order-' + status + ')'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ul className="grid gap-1" aria-label="Order status counts and percentages">
              {distribution.map(({ status, label, count }) => (
                <li key={status} className="flex items-center gap-2 text-xs">
                  <span className={'orders-legend-dot order-' + status} aria-hidden="true" />
                  <span>{label}</span>
                  <span className="ml-auto text-muted">{formatCount(count)} · {(count * 100 / summary.total_orders).toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </> : <p className="mt-4 text-sm text-muted">There are no orders to chart yet.</p>}
        </div>
      </div>
    </section>
  );
}
