export const alertCategories = [
  ['delayed', 'Delayed Shipments', 'delayed_shipment_count'],
  ['customers', 'Flagged Customers', 'flagged_customer_count'],
  ['unknown', 'Unknown Shipment Dates', 'unknown_shipment_count'],
];

const referenceFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata',
});

export const formatAlertReference = (value) => referenceFormat.format(new Date(value));

export function alertPageParams(summary, category, filters) {
  return {
    mode: summary.reference_mode,
    reference_at: summary.reference_mode === 'current' ? summary.reference_at : undefined,
    page: filters.page, page_size: 20, q: filters.q || undefined,
    priority: category === 'unknown' ? undefined : filters.priority || undefined,
    sort_order: filters.sort || (category === 'delayed' ? 'asc' : 'desc'),
  };
}

export function formatShipmentAge(value) {
  if (!Number.isFinite(value) || value < 0) return 'Unavailable';
  const days = Math.floor(value / 86400);
  const hours = Math.floor((value % 86400) / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const seconds = Math.floor(value % 60);
  const units = [[days, 'd'], [hours, 'h'], [minutes, 'm'], [seconds, 's']];
  const pieces = units.filter(([amount]) => amount > 0).slice(0, 2).map(([amount, unit]) => amount + unit);
  if (!pieces.length) return value > 0 ? '<1s' : '0s';
  if (days && pieces.length === 1 && value % 86400 > 0) return pieces[0] + ' + <1s';
  return pieces.join(' ');
}

export function alertError(error) {
  if (error.status === 401) return 'Your session has expired. Sign in to continue.';
  if (error.status === 503) return 'Alert data is temporarily unavailable. Try again shortly.';
  return 'Could not load alerts. Check your connection and try again.';
}
