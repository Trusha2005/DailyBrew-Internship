import { ArrowUpRight, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Download, Package, RotateCcw, Truck, UserRound } from 'lucide-react';
import Button from '../common/Button.jsx';
import { buildOrderCsv, formatCount, formatOrderDate, formatRupees, sortOptions, statusLabels, statuses } from '../../utils/orderUtils.js';
import { downloadFile } from '../../utils/download.js';

const statusIcons = { packed: Package, shipped: Truck, delivered: CircleCheck, returned: RotateCcw };

export function OrderStatusBadge({ status }) {
  const Icon = statusIcons[status] ?? CircleHelp;
  return <span className={'orders-status order-' + (statusLabels[status] ? status : 'unknown')}>
    <Icon size={14} aria-hidden="true" />{statusLabels[status] ?? 'Unknown'}
  </span>;
}

function DetailsButton({ order, onOpen }) {
  return <button type="button" className="orders-text-button" onClick={() => onOpen(order.order_id)}
    aria-label={'View order details for ' + order.order_id}>View details <ArrowUpRight size={14} aria-hidden="true" /></button>;
}

function ExportButton({ label, orders, customerName, file }) {
  return <Button variant="secondary" disabled={!orders.length} onClick={() => downloadFile({
    text: buildOrderCsv(orders, customerName), mime: 'text/csv;charset=utf-8', file,
  })}><Download size={16} aria-hidden="true" />{label}</Button>;
}

export function CustomerSearchResult({ result, onOpen }) {
  const { customer, latest_order: latest, matched_order: matched, orders, total_orders: total } = result;
  const initials = customer.customer_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('');
  return (
    <section className="orders-surface orders-customer" aria-labelledby="order-customer-name">
      <div className="orders-flex">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="orders-avatar" aria-hidden="true">{initials}</span>
          <div className="min-w-0">
            <p className="eyebrow text-coffee">Customer profile</p>
            <h2 id="order-customer-name" className="orders-section-title break-words">{customer.customer_name}</h2>
            <p className="text-sm text-muted">{customer.customer_phone}</p>
          </div>
        </div>
        <ExportButton label="Export customer orders CSV" orders={orders} customerName={customer.customer_name} file="customer-orders.csv" />
      </div>
      <dl className="orders-fields mt-4">
        <div><dt>Customer orders</dt><dd>{formatCount(total)}</dd></div>
        <div><dt>Total order value</dt><dd>{formatRupees(orders.reduce((sum, order) => sum + order.total, 0))}</dd></div>
        {matched && <div><dt>Matched order</dt><dd>{matched.order_id}</dd></div>}
      </dl>
      {latest && <article className="orders-latest">
        <div className="orders-flex">
          <div><p className="eyebrow text-coffee">Latest order</p><h3 className="mt-1 text-2xl font-semibold">{latest.order_id}</h3></div>
          <OrderStatusBadge status={latest.status} />
        </div>
        <p className="my-3 break-words text-sm">{latest.items}</p>
        <dl className="orders-fields">
          <div><dt>Created</dt><dd>{formatOrderDate(latest.created_at)}</dd></div>
          <div><dt>Order amount</dt><dd>{formatRupees(latest.total)}</dd></div>
          <div><dt>Courier</dt><dd>{latest.courier ?? 'Not assigned'}</dd></div>
          <div><dt>AWB</dt><dd>{latest.awb ?? 'Not assigned'}</dd></div>
          <div><dt>Shipped</dt><dd>{formatOrderDate(latest.shipped_at)}</dd></div>
          <div><dt>Delivered</dt><dd>{formatOrderDate(latest.delivered_at)}</dd></div>
        </dl>
        <DetailsButton order={latest} onOpen={onOpen} />
      </article>}
      <h3 className="mt-5 text-xl font-semibold">Customer order history</h3>
      {orders.length === 0 ? <p className="mt-2 text-sm text-muted">This customer has no orders.</p> :
        <ol className="orders-history">
          {orders.map((order) => <li key={order.order_id}>
            <div className="orders-flex">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{order.order_id}</strong>
                {order.order_id === latest?.order_id && <span className="orders-tag">Latest order</span>}
                {order.order_id === matched?.order_id && <span className="orders-tag">Matched order</span>}
              </div>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-1 break-words text-sm">{order.items}</p>
            <p className="text-xs text-muted">{formatOrderDate(order.created_at)}{order.courier ? ' · ' + order.courier : ''}</p>
            <div className="orders-flex mt-2"><strong>{formatRupees(order.total)}</strong><DetailsButton order={order} onOpen={onOpen} /></div>
          </li>)}
        </ol>}
    </section>
  );
}

export function OrdersTable({ settings, summary, state, onSettings, onRetry, onOpen, onCustomer }) {
  const listing = state.data;
  const nearbyPages = listing?.total_pages > 1
    ? [...new Set([1, listing.page - 1, listing.page, listing.page + 1, listing.total_pages])]
      .filter((page) => page >= 1 && page <= listing.total_pages)
    : [];
  const columns = ['Order ID', 'Customer Name', 'Phone Number', 'Order Date', 'Order Status', 'Courier', 'Order Amount', 'Actions'];
  return (
    <section className="orders-surface orders-list" aria-labelledby="order-list-title">
      <div className="orders-flex">
        <div><h2 id="order-list-title" className="orders-section-title">All orders</h2><p className="text-sm text-muted">Browse and filter the order register.</p></div>
        <ExportButton label="Export current page CSV" orders={listing?.items ?? []} file="orders-page.csv" />
      </div>
      <div className="orders-filters" role="group" aria-label="Filter orders by status">
        {['', ...statuses].map((status) => <button key={status} type="button" aria-pressed={status === settings.status}
          onClick={() => onSettings({ status, page: 1 })}>
          {statusLabels[status] ?? 'All Orders'}{summary && <span>{formatCount(summary[status || 'total_orders'])}</span>}
        </button>)}
      </div>
      <div className="orders-flex orders-sort">
        <label>Sort by <select value={settings.sort} onChange={(event) => onSettings({ sort: event.target.value, page: 1 })}>
          {Object.entries(sortOptions).map(([key, option]) => <option key={key} value={key}>{option[2]}</option>)}
        </select></label>
        <label>Orders per page <select value={settings.pageSize} onChange={(event) => onSettings({ pageSize: Number(event.target.value), page: 1 })}>
          {[10, 20, 50, 100].map((size) => <option key={size}>{size}</option>)}
        </select></label>
      </div>
      {!listing && !state.error && <LoadingOrders label="Loading orders" />}
      {state.error && <OrderIssue message={state.error} onRetry={onRetry} />}
      {listing && <>
        {listing.items.length ? (
          <div className="orders-table-scroll" role="region" tabIndex={0} aria-label="Scrollable order list">
            <table>
              <caption className="sr-only">Orders on the current page</caption>
              <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{listing.items.map((order) => <tr key={order.order_id}>
                <th scope="row">{order.order_id}</th>
                <td>{order.customer_name}</td><td>{order.customer_phone}</td>
                <td>{formatOrderDate(order.created_at)}</td><td><OrderStatusBadge status={order.status} /></td>
                <td>{order.courier ?? 'Not assigned'}</td><td className="font-semibold">{formatRupees(order.total)}</td>
                <td><div className="grid gap-1">
                  <DetailsButton order={order} onOpen={onOpen} />
                  <button type="button" className="orders-text-button" onClick={() => onCustomer(order.customer_phone)}
                    aria-label={'View customer history for ' + order.order_id}><UserRound size={14} aria-hidden="true" /> Customer history</button>
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
        ) : <p className="py-5 text-sm text-muted">{listing.total_items ? 'There are no orders on this page.' : 'No orders match the selected filter.'}</p>}
        <nav className="orders-flex mt-4" aria-label="Order pagination">
          <p className="text-sm text-muted" role="status">
            {listing.total_pages > 0 ? 'Page ' + listing.page + ' of ' + listing.total_pages + ' · ' : ''}{formatCount(listing.total_items)} orders
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={listing.page <= 1} onClick={() => onSettings({ page: listing.page - 1 })}><ChevronLeft size={16} aria-hidden="true" />Previous</Button>
            {listing.total_pages > 1 && <select aria-label="Go to page" value={listing.page} onChange={(event) => onSettings({ page: Number(event.target.value) })}>
              {nearbyPages.map((page) => <option key={page}>{page}</option>)}
            </select>}
            <Button variant="secondary" disabled={listing.page >= listing.total_pages} onClick={() => onSettings({ page: listing.page + 1 })}>Next<ChevronRight size={16} aria-hidden="true" /></Button>
          </div>
        </nav>
      </>}
    </section>
  );
}

export function LoadingOrders({ label }) {
  return <div className="orders-skeleton motion-safe:animate-pulse" role="status"><span className="sr-only">{label}…</span></div>;
}

export function OrderIssue({ message, onRetry }) {
  return <div className="orders-issue orders-flex" role="alert">
    <p>{message}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
  </div>;
}
