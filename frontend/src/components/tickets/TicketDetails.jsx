import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Copy, MessageCircle, PackageSearch, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../common/Button.jsx';
import OrderDetailsDrawer from '../orders/OrderDetailsDrawer.jsx';
import { LoadingOrders, OrderIssue, OrderStatusBadge } from '../orders/OrderRecords.jsx';
import { getSuggestedReply, getTicketDetails, updateTicketStatus } from '../../services/ticketService.js';
import { formatOrderDate, formatRupees } from '../../utils/orderUtils.js';
import { hasDraftEdits, makeDraft, ticketError, ticketLabels } from '../../utils/ticketUtils.js';
import { TicketStatus } from './TicketInbox.jsx';

function LatestOrder({ ticket, onOpenOrder, onHistory }) {
  const order = ticket.latest_order;
  return <section className="ticket-order" aria-labelledby="ticket-latest-title">
    <div className="ticket-flex">
      <div>
        <p className="eyebrow text-caramel">Most recent purchase</p>
        <h3 id="ticket-latest-title" className="mt-1 text-xl font-semibold">Latest order</h3>
      </div>
      <PackageSearch size={24} className="text-caramel" aria-hidden="true" />
    </div>
    {!order ? <p className="mt-2 text-sm text-sidebar-muted">No order history is available.</p> : <>
      <div className="ticket-flex mt-3"><strong>{order.order_id}</strong><OrderStatusBadge status={order.status} /></div>
      <p className="mt-2 break-words text-sm">{order.items}</p>
      <dl className="ticket-fields mt-3">
        <div><dt>Total</dt><dd>{formatRupees(order.total)}</dd></div>
        <div><dt>Created</dt><dd>{formatOrderDate(order.created_at)}</dd></div>
        <div><dt>Courier</dt><dd>{order.courier ?? 'Not assigned'}</dd></div>
        <div><dt>AWB</dt><dd>{order.awb ?? 'Not assigned'}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <button type="button" className="ticket-light-link" onClick={() => onOpenOrder(order.order_id)}>View Order Details <ArrowUpRight size={14} aria-hidden="true" /></button>
        <button type="button" className="ticket-light-link" onClick={onHistory}>View Customer History ({ticket.customer_order_count}) <ArrowUpRight size={14} aria-hidden="true" /></button>
      </div>
    </>}
  </section>;
}

function Warnings({ warnings }) {
  return warnings.length > 0 && <ul className="ticket-warnings" aria-label="Manual review warnings">
    {warnings.map((warning) => <li key={warning}>{warning}</li>)}
  </ul>;
}

function ReplyEditor({ ticket, reply, draft, setDraft, requestReply, confirm, copy, notice }) {
  const edited = hasDraftEdits(reply.data, draft);
  if (ticket.status === 'closed') return <section aria-labelledby="reply-title" className="ticket-reply">
    <h3 id="reply-title" className="text-xl font-semibold">Suggested reply</h3>
    <p className="mt-2 text-sm text-muted">Reopen this ticket to generate a new draft.</p>
  </section>;
  function regenerate() {
    if (!edited) requestReply();
    else confirm('Replace edited draft?', 'Generate Reply will use the current ticket and order information.', requestReply);
  }
  function reset() {
    confirm('Reset edited draft?', 'Reset Draft restores the original suggestion, including its email subject.', () => setDraft(makeDraft(reply.data)));
  }
  return <section className="ticket-reply" aria-labelledby="reply-title">
    <div className="ticket-flex">
      <div><h3 id="reply-title" className="text-xl font-semibold">Suggested reply</h3><p className="mt-1 text-xs text-muted">Review and edit this draft before sharing it.</p></div>
      {reply.data && <span className="ticket-badge">Rule-based draft</span>}
    </div>
    {reply.loading && <p role="status" className="mt-2 text-sm text-coffee">Generating suggested reply…</p>}
    {reply.error && <OrderIssue message={reply.error} />}
    {reply.data && <>
      <Warnings warnings={reply.data.warnings.filter((warning) => !ticket.warnings.includes(warning))} />
      {reply.data.requires_manual_review && <p className="mt-2 text-xs font-semibold text-warning">Manual review required</p>}
      {ticket.channel === 'email' && <label className="ticket-editor-label">Suggested email subject
        <input value={draft.subject} disabled={reply.loading} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} />
      </label>}
      <label className="ticket-editor-label">Reply draft
        <textarea value={draft.text} disabled={reply.loading} rows={7} onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
      </label>
      <p className="mt-1 text-xs text-muted">{draft.text.length} characters{edited ? ' · Edited draft' : ''}</p>
    </>}
    <div className="mt-3 flex flex-wrap gap-2">
      <Button variant="secondary" onClick={regenerate} disabled={Boolean(reply.loading)}><RefreshCw size={15} aria-hidden="true" />Generate Reply</Button>
      <Button disabled={Boolean(reply.loading) || !draft.text.trim()} onClick={() => copy('Reply', draft.text)}><Copy size={15} aria-hidden="true" />Copy Reply</Button>
      {ticket.channel === 'email' && <Button variant="secondary" disabled={Boolean(reply.loading) || !draft.subject.trim()}
        onClick={() => copy('Subject', draft.subject)}>Copy Subject</Button>}
      <Button variant="secondary" disabled={!edited || Boolean(reply.loading)} onClick={reset}>Reset Draft</Button>
    </div>
    {notice && notice.scope !== 'Phone number' && <p role="status" className="mt-2 text-sm text-coffee">{notice.text}</p>}
  </section>;
}

export default function TicketDetails({ id, onBack, onDirty, onBusy, confirm, onUpdated }) {
  const navigate = useNavigate();
  const heading = useRef(null);
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  const [reply, setReply] = useState({});
  const [draft, setDraft] = useState({ text: '', subject: '' });
  const [notice, setNotice] = useState(null);
  const [updateError, setUpdateError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const replyRequest = useRef(null);
  const statusRequest = useRef(null);
  const lifecycle = useRef(null);
  const ticket = state.data;
  const isOpen = ticket?.status === 'open';
  const edited = hasDraftEdits(reply.data, draft);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    lifecycle.current = controller;
    getTicketDetails(id, { signal }).then((data) => {
      if (!signal.aborted) setState({ data });
    }).catch((error) => {
      if (!signal.aborted) setState({ error: ticketError(error) });
    });
    return () => controller.abort();
  }, [id, version]);

  useEffect(() => () => {
    replyRequest.current?.abort();
    statusRequest.current?.abort();
  }, []);

  function requestReply() {
    if (replyRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    replyRequest.current = controller;
    setReply((previous) => ({ ...previous, loading: true, error: '' }));
    setNotice(null);
    getSuggestedReply(id, { signal }).then((data) => {
      if (signal.aborted) return;
      setDraft(makeDraft(data));
      setReply({ data });
    }).catch((error) => {
      if (!signal.aborted) setReply((previous) => ({ ...previous, loading: false, error: ticketError(error) }));
    }).finally(() => {
      if (replyRequest.current === controller) replyRequest.current = null;
    });
  }

  useEffect(() => {
    if (isOpen) requestReply();
    return () => {
      replyRequest.current?.abort();
      replyRequest.current = null;
    };
  }, [id, isOpen]);

  useEffect(() => { onDirty(edited); }, [edited, onDirty]);
  useEffect(() => { heading.current?.focus(); }, []);

  async function copy(label, value) {
    const signal = lifecycle.current?.signal;
    try {
      await navigator.clipboard.writeText(value);
      if (!signal?.aborted) setNotice({ scope: label, text: label + ' copied.' });
    } catch {
      if (!signal?.aborted) setNotice({ scope: label, text: 'Could not copy. Select the text and copy it manually.' });
    }
  }

  function changeStatus() {
    const status = isOpen ? 'closed' : 'open';
    const note = isOpen ? 'This closes the ticket without sending any message.' : 'This returns the ticket to the open inbox.';
    confirm(isOpen ? 'Mark ticket as closed?' : 'Reopen ticket?',
      edited ? note + ' Your edited draft will be discarded.' : note, async () => {
        if (statusRequest.current) return;
        const controller = new AbortController();
        const { signal } = controller;
        statusRequest.current = controller;
        setUpdating(true);
        onBusy(true);
        setUpdateError('');
        try {
          const result = await updateTicketStatus(id, status, { signal });
          if (signal.aborted) return;
          replyRequest.current?.abort();
          replyRequest.current = null;
          setState({ data: { ...ticket, status: result.status } });
          setDraft({ text: '', subject: '' });
          setReply({});
          setNotice(null);
          onUpdated();
        } catch (error) {
          if (!signal.aborted) setUpdateError(ticketError(error));
        } finally {
          if (statusRequest.current === controller) statusRequest.current = null;
          if (!signal.aborted) {
            setUpdating(false);
            onBusy(false);
          }
        }
      });
  }

  function viewHistory() {
    if (statusRequest.current) return;
    const go = () => navigate('/admin/orders', { state: { ticketCustomerPhone: ticket.customer_phone } });
    if (edited) confirm('Discard edited draft?', 'Opening Order Management leaves this ticket and discards the current draft.', go);
    else go();
  }

  return <article className="ticket-surface ticket-detail" aria-labelledby="ticket-detail-title">
    <div className="ticket-flex">
      <h2 id="ticket-detail-title" className="text-2xl font-semibold" tabIndex={-1} ref={heading}>{id}</h2>
      <Button variant="secondary" className="ticket-back" disabled={updating} onClick={onBack}><ArrowLeft size={15} aria-hidden="true" />Back to inbox</Button>
      {ticket && <TicketStatus status={ticket.status} />}
    </div>
    {state.error ? <OrderIssue message={state.error} onRetry={() => { setState({}); setVersion((n) => n + 1); }} /> :
      !ticket ? <LoadingOrders label="Loading ticket details" /> : <>
        <dl className="ticket-fields my-4">
          <div><dt>Customer</dt><dd>{ticket.customer_name}</dd></div>
          <div><dt>Phone</dt><dd>{ticket.customer_phone}
            <button type="button" className="ticket-link ml-2" aria-label="Copy customer phone" onClick={() => copy('Phone number', ticket.customer_phone)}><Copy size={14} aria-hidden="true" /></button>
          </dd></div>
          <div><dt>Channel</dt><dd>{ticketLabels[ticket.channel]}</dd></div>
          <div><dt>Created</dt><dd>{formatOrderDate(ticket.created_at)}</dd></div>
        </dl>
        {notice?.scope === 'Phone number' && <p role="status" className="mb-3 text-sm text-coffee">{notice.text}</p>}
        <section className="ticket-message" aria-labelledby="customer-message-title">
          <h3 id="customer-message-title" className="flex items-center gap-2 text-lg font-semibold"><MessageCircle size={17} aria-hidden="true" />Customer message</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">{ticket.message}</p>
        </section>
        <Warnings warnings={ticket.warnings} />
        <LatestOrder ticket={ticket} onOpenOrder={setOrderId} onHistory={viewHistory} />
        <ReplyEditor ticket={ticket} reply={reply} draft={draft} setDraft={setDraft} requestReply={requestReply}
          confirm={confirm} copy={copy} notice={notice} />
        <div className="ticket-flex mt-4">
          <p className="text-xs text-muted" role="status">{updating ? 'Updating ticket status…' : 'Closing a ticket updates its inbox status.'}</p>
          <Button variant="secondary" disabled={updating} onClick={changeStatus}>{isOpen ? 'Mark as Closed' : 'Reopen Ticket'}</Button>
        </div>
        {updateError && <OrderIssue message={updateError} />}
      </>}
    {orderId && <OrderDetailsDrawer key={orderId} orderId={orderId} onClose={() => setOrderId(null)} />}
  </article>;
}
