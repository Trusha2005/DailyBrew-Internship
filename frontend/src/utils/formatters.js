export const UNAVAILABLE = 'Unavailable';
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const latency = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });

export const formatNumber = (value) => Number.isFinite(value) ? number.format(value) : UNAVAILABLE;
export const formatSeconds = (value) => Number.isFinite(value) ? `${latency.format(value)} s` : UNAVAILABLE;
export const formatPercent = (value) => Number.isFinite(value) ? `${number.format(value)}%` : UNAVAILABLE;
export const formatDate = (value) => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : UNAVAILABLE;
export const formatLabel = (value) => value ? value.replaceAll(/[-_]/g, ' ') : UNAVAILABLE;

export function formatMoney(value, currency = 'USD', digits = currency === 'USD' ? 4 : 2) {
  if (!Number.isFinite(value)) return UNAVAILABLE;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(value);
}
