import { ArrowUpRight, ChevronLeft, ChevronRight, Mail, MessageCircle, Search } from 'lucide-react';
import Button from '../common/Button.jsx';
import { LoadingOrders, OrderIssue } from '../orders/OrderRecords.jsx';
import { formatCount, formatOrderDate } from '../../utils/orderUtils.js';
import { ticketLabels } from '../../utils/ticketUtils.js';

export function TicketStatus({ status }) {
  return <span className={'ticket-badge ticket-' + status}>{ticketLabels[status] ?? 'Unknown'}</span>;
}

export function CustomerInitials({ name }) {
  return <span className="ticket-avatar" aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</span>;
}

export default function TicketInbox({ state, filters, selected, onSelect, onFilters, onReload, selectionDisabled }) {
  const { data, error } = state;
  return (
    <section className="ticket-surface ticket-inbox" aria-labelledby="ticket-inbox-title">
      <h2 className="text-2xl font-semibold" id="ticket-inbox-title">Ticket inbox</h2>
      {filters.customer_phone && <div className="ticket-warnings">
        <p>Customer filter: {filters.customer_phone}</p>
        <button type="button" className="ticket-link" onClick={() => onFilters({ customer_phone: undefined, page: 1 })}>Show all customers</button>
      </div>}
      <form className="ticket-search" onSubmit={(event) => {
        event.preventDefault();
        onFilters({ q: new FormData(event.currentTarget).get('search').trim(), page: 1 });
      }}>
        <label htmlFor="ticket-search">Search tickets</label>
        <input type="search" name="search" id="ticket-search" placeholder="ID, customer, phone, or message" maxLength={120} autoComplete="off" />
        <Button type="submit" aria-label="Search tickets"><Search size={17} aria-hidden="true" /></Button>
      </form>
      <div className="ticket-filters">
        <label>Status<select value={filters.status} onChange={(event) => onFilters({ status: event.target.value, page: 1 })}>
          <option value="">All tickets</option><option value="open">Open</option><option value="closed">Closed</option>
        </select></label>
        <label>Channel<select value={filters.channel} onChange={(event) => onFilters({ channel: event.target.value, page: 1 })}>
          <option value="">All channels</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option>
        </select></label>
        <label>Sort<select value={filters.sort_order} onChange={(event) => onFilters({ sort_order: event.target.value, page: 1 })}>
          <option value="desc">Newest first</option><option value="asc">Oldest first</option>
        </select></label>
      </div>
      {filters.q && <button type="button" className="ticket-link mb-2" onClick={() => {
        document.getElementById('ticket-search').value = '';
        onFilters({ q: '', page: 1 });
      }}>Clear search</button>}
      {error ? <OrderIssue message={error} onRetry={onReload} /> : !data ? <LoadingOrders label="Loading support tickets" /> : <>
        {data.items.length ? <ul className="ticket-list" aria-label="Tickets on this page">
          {data.items.map((ticket) => {
            const ChannelIcon = ticket.channel === 'email' ? Mail : MessageCircle;
            return <li key={ticket.ticket_id}>
              <button type="button" className="ticket-list-item" disabled={selectionDisabled} aria-current={selected === ticket.ticket_id || undefined}
                aria-label={'Open ticket ' + ticket.ticket_id + ' for ' + ticket.customer_name}
                onClick={(event) => onSelect(ticket.ticket_id, event.currentTarget)}>
                <CustomerInitials name={ticket.customer_name} />
                <div className="min-w-0">
                  <strong className="block break-words text-sm">{ticket.customer_name}</strong>
                  <span className="ticket-channel"><ChannelIcon size={13} aria-hidden="true" />{ticketLabels[ticket.channel]} · {ticket.ticket_id}</span>
                  <span className="line-clamp-2 break-words text-sm text-muted">{ticket.message}</span>
                  <span className="block text-xs text-muted">{formatOrderDate(ticket.created_at)}</span>
                </div>
                <div className="grid justify-items-end gap-2"><TicketStatus status={ticket.status} /><ArrowUpRight size={15} aria-hidden="true" /></div>
              </button>
            </li>;
          })}
        </ul> : <p className="py-5 text-sm text-muted" role="status">No tickets match your search and filters.</p>}
        <nav className="ticket-pagination" aria-label="Ticket pagination">
          <p className="text-xs text-muted" role="status">{data.total_pages ? 'Page ' + data.page + ' of ' + data.total_pages + ' · ' : ''}{formatCount(data.total_items)} tickets</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={data.page <= 1} onClick={() => onFilters({ page: data.page - 1 })}>
              <ChevronLeft size={15} aria-hidden="true" />Previous
            </Button>
            <Button variant="secondary" disabled={data.page >= data.total_pages} onClick={() => onFilters({ page: data.page + 1 })}>
              Next<ChevronRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </nav>
      </>}
    </section>
  );
}
