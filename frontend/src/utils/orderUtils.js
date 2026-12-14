import { toCsv } from './analyticsExport.js';

export const statuses = ['packed', 'shipped', 'delivered', 'returned'];
export const statusLabels = { packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', returned: 'Returned' };
export const sortOptions = {
  newest: ['created_at', 'desc', 'Newest first'],
  oldest: ['created_at', 'asc', 'Oldest first'],
  id: ['order_id', 'asc', 'Order ID'],
  highest: ['total', 'desc', 'Highest order value'],
  lowest: ['total', 'asc', 'Lowest order value'],
};

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const counts = new Intl.NumberFormat('en-IN');
const dates = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
});

export const formatRupees = (value) => Number.isFinite(value) ? rupees.format(value) : 'Not available';
export const formatCount = (value) => Number.isFinite(value) ? counts.format(value) : 'Not available';

export function formatOrderDate(value) {
  if (!value) return 'Not available';
  // The source timestamps have no offset and represent India local time.
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) ? value + '+05:30' : value;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 'Not available' : dates.format(date);
}

export function validateSearch(query, type) {
  if (!query) return 'Enter a phone number, order ID or AWB to search.';
  if (type === 'phone' && !/^[0-9]{10}$/.test(query)) return 'Enter a 10-digit phone number.';
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(query)) return 'Enter a valid order ID, AWB or phone number.';
  return '';
}

export function orderError(error, fallback = 'Could not load orders. Try again.') {
  if (error.status === 401) return 'Your session has expired. Sign in to continue.';
  if (error.status === 404) return fallback;
  if (error.status === 409) return 'This identifier matches more than one type. Choose Phone number, Order ID or AWB number and search again.';
  if (error.status === 422) return 'Check the search format and try again.';
  if (error.status === 503) return 'The order database is temporarily unavailable. Try again shortly.';
  return 'Could not reach the order service. Check your connection and try again.';
}

export function orderJourney(order) {
  const stages = [{ title: 'Order created', detail: formatOrderDate(order.created_at) }];
  if (statuses.includes(order.status)) {
    stages.push({ title: 'Packed', detail: order.status === 'packed' ? 'Shipment details have not been assigned.' : 'Packing time unavailable.' });
  }
  if (order.shipped_at || ['shipped', 'delivered', 'returned'].includes(order.status)) {
    stages.push({ title: 'Shipped', detail: order.shipped_at ? formatOrderDate(order.shipped_at) : 'Shipment date unavailable.' });
  }
  if (order.delivered_at || order.status === 'delivered') {
    stages.push({ title: 'Delivered', detail: order.delivered_at ? formatOrderDate(order.delivered_at) : 'Delivery date unavailable.' });
  }
  if (order.status === 'returned') stages.push({ title: 'Returned', detail: 'Return date unavailable.' });
  return stages;
}

export function buildOrderCsv(orders, customerName) {
  return toCsv(orders.map((order) => ({
    'Order ID': order.order_id, 'Customer Name': customerName ?? order.customer_name,
    'Phone Number': order.customer_phone, 'Created At (IST)': order.created_at, Status: order.status,
    Courier: order.courier, AWB: order.awb, Pincode: order.pincode, Products: order.items,
    'Order Amount (INR)': order.total, 'Shipped At (IST)': order.shipped_at, 'Delivered At (IST)': order.delivered_at,
  })));
}
