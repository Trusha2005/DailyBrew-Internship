import { useEffect, useRef, useState } from 'react';
import { ChevronRight, CircleCheck, Inbox, Mail, MessageCircle, RefreshCw, TicketCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button.jsx';
import { LoadingOrders, OrderIssue } from '../../components/orders/OrderRecords.jsx';
import TicketDetails from '../../components/tickets/TicketDetails.jsx';
import TicketInbox from '../../components/tickets/TicketInbox.jsx';
import { getTicketSummary, getTickets } from '../../services/ticketService.js';
import { formatCount } from '../../utils/orderUtils.js';
import { ticketError } from '../../utils/ticketUtils.js';
import '../../styles/orders.css';
import '../../styles/tickets.css';

function ConfirmTicketAction({ action, dismiss }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const origin = document.activeElement;
    element.showModal();
    cancel.current.focus();
    return () => {
      if (element.open) element.close();
      if (origin?.isConnected) origin.focus();
    };
  }, []);
  return <dialog ref={dialog} className="ticket-confirm" aria-labelledby="ticket-confirm-title" aria-describedby="ticket-confirm-description"
    onCancel={(event) => { event.preventDefault(); dismiss(); }}>
    <h2 id="ticket-confirm-title" className="text-2xl font-semibold">{action.title}</h2>
    <p id="ticket-confirm-description" className="mt-2 text-sm text-muted">{action.message}</p>
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <Button ref={cancel} variant="secondary" onClick={dismiss}>Cancel</Button>
      <Button onClick={() => { dismiss(); action.run(); }}>Confirm</Button>
    </div>
  </dialog>;
}

function TicketOverview({ summary }) {
  const metrics = [
    ['Total Tickets', formatCount(summary.total_tickets), Inbox],
    ['Open Tickets', formatCount(summary.open_tickets), MessageCircle],
    ['Closed Tickets', formatCount(summary.closed_tickets), CircleCheck],
    ['Closed Ticket Percentage', summary.closed_ticket_percentage + '%', TicketCheck],
  ];
  return <section aria-labelledby="ticket-overview-title">
    <div className="ticket-flex mb-2">
      <h2 id="ticket-overview-title" className="text-2xl font-semibold">At a glance</h2>
      <p className="flex flex-wrap gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1"><MessageCircle size={14} aria-hidden="true" />{summary.whatsapp_tickets} WhatsApp</span>
        <span className="inline-flex items-center gap-1"><Mail size={14} aria-hidden="true" />{summary.email_tickets} email</span>
      </p>
    </div>
    <dl className="ticket-kpis">
      {metrics.map(([label, value, Icon]) => <div key={label} className="ticket-surface ticket-kpi">
        <dt className="flex items-start gap-2 text-xs font-semibold"><Icon size={16} className="shrink-0 text-coffee" aria-hidden="true" />{label}</dt>
        <dd className="mt-2 font-display text-2xl font-semibold">{value}</dd>
      </div>)}
    </dl>
  </section>;
}

export default function SupportTickets() {
  const { pathname, state: routeState } = useLocation();
  const navigate = useNavigate();
  const startingScope = /^[0-9]{10}$/.test(routeState?.alertCustomerPhone ?? '') ? routeState.alertCustomerPhone : '';
  const [summary, setSummary] = useState({});
  const [list, setList] = useState({});
  const [filters, setFilters] = useState(() => ({
    status: startingScope ? 'open' : '', channel: '', sort_order: 'desc', page: 1, q: '', customer_phone: startingScope,
  }));
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [updatingTicket, setUpdatingTicket] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const listRequest = useRef(null);
  const summaryRequest = useRef(null);
  const ticketTrigger = useRef(null);

  useEffect(() => {
    if (routeState?.alertCustomerPhone) navigate(pathname, { replace: true, state: null });
  }, [routeState, pathname, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    summaryRequest.current = controller;
    const { signal } = controller;
    getTicketSummary({ signal }).then((data) => {
      if (!signal.aborted) setSummary({ data });
    }).catch((error) => {
      if (!signal.aborted) setSummary({ error: ticketError(error) });
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const controller = new AbortController();
    listRequest.current = controller;
    const { signal } = controller;
    getTickets({
      ...filters, page_size: 20, status: filters.status || undefined,
      channel: filters.channel || undefined, customer_phone: filters.customer_phone || undefined,
    }, { signal })
      .then((data) => {
        if (signal.aborted) return;
        if (data.total_pages > 0 && data.page > data.total_pages) {
          setFilters((current) => ({ ...current, page: data.total_pages }));
        } else setList({ data });
      }).catch((error) => {
        if (!signal.aborted) setList({ error: ticketError(error) });
      });
    return () => controller.abort();
  }, [filters, revision]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!selected && ticketTrigger.current?.isConnected) ticketTrigger.current.focus();
  }, [selected]);

  function confirm(title, message, run) {
    setConfirmation({ title, message, run });
  }

  function select(id, trigger) {
    if (id === selected) return;
    const change = () => {
      if (trigger) ticketTrigger.current = trigger;
      setDirty(false);
      setSelected(id);
    };
    if (dirty) confirm('Discard edited draft?', 'Leaving this ticket will discard the draft edits.', change);
    else change();
  }

  function reload() {
    listRequest.current?.abort();
    summaryRequest.current?.abort();
    setSummary({});
    setList({});
    setRevision((current) => current + 1);
  }

  function updateFilters(changes) {
    if (Object.keys(changes).every((key) => filters[key] === changes[key])) return;
    listRequest.current?.abort();
    setList({});
    setFilters((current) => ({ ...current, ...changes }));
  }

  return <div className="tickets-page">
    <header className="ticket-hero">
      <nav className="flex flex-wrap items-center gap-1 text-xs text-coffee" aria-label="Breadcrumb">
        <Link to="/admin" className="underline">Admin Studio</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Support Tickets</span>
      </nav>
      <div className="ticket-flex mt-3">
        <div>
          <p className="eyebrow text-coffee">A little care in every cup</p>
          <h1 className="ticket-title">Support Studio<span className="text-coffee">.</span></h1>
          <p className="mt-2 text-sm text-muted">Turn customer concerns into better coffee experiences.</p>
        </div>
        <Button variant="secondary" onClick={reload}><RefreshCw size={15} aria-hidden="true" />Refresh inbox</Button>
      </div>
    </header>
    {summary.data ? <TicketOverview summary={summary.data} /> : summary.error ? <OrderIssue message={summary.error} onRetry={reload} /> :
      <LoadingOrders label="Loading ticket overview" />}
    <div className="ticket-workspace" data-selected={Boolean(selected)}>
      <TicketInbox state={list} filters={filters} selected={selected} onSelect={select} onFilters={updateFilters} onReload={reload} selectionDisabled={updatingTicket} />
      {selected ? <TicketDetails key={selected} id={selected} onBack={() => select(null)} onDirty={setDirty}
        onBusy={setUpdatingTicket} confirm={confirm} onUpdated={reload} /> :
        <section className="ticket-surface ticket-blank" aria-label="Ticket details">
          <Inbox size={30} strokeWidth={1.25} aria-hidden="true" />
          <h2 className="mt-3 text-2xl font-semibold">Select a ticket</h2>
          <p className="mt-1 text-sm text-muted">Read the message, check the latest order, and prepare a reply.</p>
        </section>}
    </div>
    {confirmation && <ConfirmTicketAction key={confirmation.title} action={confirmation} dismiss={() => setConfirmation(null)} />}
  </div>;
}
