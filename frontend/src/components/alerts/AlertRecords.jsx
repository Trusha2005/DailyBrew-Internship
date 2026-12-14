import { AlertTriangle, ChevronLeft, ChevronRight, CircleHelp, Clock, ExternalLink } from 'lucide-react';
import Button from '../common/Button.jsx';
import { OrderStatusBadge } from '../orders/OrderRecords.jsx';
import { formatCount, formatOrderDate } from '../../utils/orderUtils.js';
import { formatShipmentAge } from '../../utils/alertUtils.js';

const priorities = {
  high: ['High', AlertTriangle],
  medium: ['Medium', Clock],
  unknown: ['Date unavailable', CircleHelp],
};

export function AlertPriorityBadge({ priority }) {
  const [label, Icon] = priorities[priority] ?? priorities.unknown;
  return <span className={'alert-priority alert-' + priority}><Icon size={14} aria-hidden="true" />{label}</span>;
}

function RowAction({ children, onClick }) {
  return <button type="button" className="alert-link" onClick={onClick}>{children}<ExternalLink size={13} aria-hidden="true" /></button>;
}

function CustomerCell({ record }) {
  return <><strong>{record.customer_name}</strong><span className="alert-secondary">{record.customer_phone}</span></>;
}

function Cell({ label, children }) {
  return <td role="cell"><span className="alert-cell-label" aria-hidden="true">{label}</span><div>{children}</div></td>;
}

export function AlertRecords({ category, records, onOrder, onHistory, onTickets }) {
  const customers = category === 'customers';
  const unknown = category === 'unknown';
  const columns = customers ? ['Customer', 'Open tickets', 'Closed tickets', 'Latest open ticket', 'Latest order', 'Priority', 'Actions']
    : ['Order ID', 'Customer', 'Courier', 'AWB', ...(unknown ? ['Shipment date status'] : ['Shipment date', 'Shipment age', 'Priority']), 'Actions'];
  return <div className="alert-table-scroll" tabIndex={0} role="region" aria-label="Scrollable alert records">
    <table className="alert-table" role="table">
      <caption className="sr-only">{customers ? 'Flagged customers' : unknown ? 'Orders with unknown shipment dates' : 'Delayed shipments'}</caption>
      <thead role="rowgroup"><tr role="row">{columns.map((column) => <th role="columnheader" key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody role="rowgroup">{records.map((record) => customers ? (
        <tr key={record.customer_phone} role="row">
          <th scope="row" role="rowheader"><CustomerCell record={record} /></th>
          <Cell label="Open tickets">{record.open_ticket_count}<span className="alert-secondary alert-ticket-ids">{record.open_ticket_ids.join(', ')}</span></Cell>
          <Cell label="Closed tickets">{record.closed_ticket_count}</Cell><Cell label="Latest ticket">{formatOrderDate(record.latest_open_ticket_at)}</Cell>
          <Cell label="Latest order">{record.latest_order ? <OrderStatusBadge status={record.latest_order.status} /> : 'Unavailable'}</Cell>
          <Cell label="Priority"><AlertPriorityBadge priority={record.priority} /></Cell>
          <Cell label="Actions"><div className="grid gap-2">
            <RowAction onClick={() => onHistory(record.customer_phone)}>View Customer Orders</RowAction>
            <RowAction onClick={() => onTickets(record.customer_phone)}>View Open Tickets</RowAction>
          </div></Cell>
        </tr>
      ) : (
        <tr key={record.order_id} role="row">
          <th scope="row" role="rowheader">{record.order_id}</th><Cell label="Customer"><CustomerCell record={record} /></Cell>
          <Cell label="Courier">{record.courier ?? 'Unavailable'}</Cell><Cell label="AWB">{record.awb ?? 'Unavailable'}</Cell>
          {unknown ? <Cell label="Shipment date"><AlertPriorityBadge priority="unknown" /></Cell> : <>
            <Cell label="Shipment date">{formatOrderDate(record.shipped_at)}</Cell>
            <Cell label="Shipment age"><strong>{formatShipmentAge(record.shipment_age_seconds)}</strong>
              <span className="alert-secondary">{formatShipmentAge(record.seconds_beyond_threshold)} past threshold</span></Cell>
            <Cell label="Priority"><AlertPriorityBadge priority={record.priority} /></Cell>
          </>}
          <Cell label="Actions"><div className="grid gap-2">
            <RowAction onClick={() => onOrder(record.order_id)}>View Order</RowAction>
            {!unknown && <RowAction onClick={() => onHistory(record.customer_phone)}>View Customer History</RowAction>}
          </div></Cell>
        </tr>
      ))}</tbody>
    </table>
  </div>;
}

export function AlertPagination({ result, onPage }) {
  return <nav className="alert-flex mt-4" aria-label="Alert pagination">
    <p className="text-xs text-muted" role="status">
      {result.total_pages ? 'Page ' + result.page + ' of ' + result.total_pages + ' · ' : ''}{formatCount(result.total_items)} matching records
    </p>
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" disabled={result.page <= 1} onClick={() => onPage(result.page - 1)}>
        <ChevronLeft size={15} aria-hidden="true" />Previous
      </Button>
      <Button variant="secondary" disabled={result.page >= result.total_pages} onClick={() => onPage(result.page + 1)}>
        Next<ChevronRight size={15} aria-hidden="true" />
      </Button>
    </div>
  </nav>;
}
