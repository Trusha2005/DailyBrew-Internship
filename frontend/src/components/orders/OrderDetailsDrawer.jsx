import { useEffect, useRef, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import Button from '../common/Button.jsx';
import { getOrderDetails } from '../../services/orderService.js';
import { formatOrderDate, formatRupees, orderError, orderJourney } from '../../utils/orderUtils.js';
import { LoadingOrders, OrderIssue, OrderStatusBadge } from './OrderRecords.jsx';

function OrderTimeline({ order }) {
  return <section aria-labelledby="order-timeline-title" className="mt-6">
    <h3 id="order-timeline-title" className="text-xl font-semibold">Order journey</h3>
    <ol className="orders-timeline">{orderJourney(order).map(({ title, detail }) => (
      <li key={title}><strong>{title}</strong><p className="text-sm text-muted">{detail}</p></li>
    ))}</ol>
  </section>;
}

export default function OrderDetailsDrawer({ orderId, onClose }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState({});
  const [retry, setRetry] = useState(0);
  const [feedback, setFeedback] = useState('');
  const order = state.data;

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    const workspace = element.closest('.workspace-scroll');
    const previousOverflow = workspace?.style.overflow;
    if (workspace) workspace.style.overflow = 'hidden';
    element.showModal();
    closeButton.current.focus();
    return () => {
      if (element.open) element.close();
      if (workspace) workspace.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getOrderDetails(orderId, { signal }).then((data) => {
      if (!signal.aborted) setState({ data });
    }).catch((error) => {
      if (!signal.aborted) setState({ error: orderError(error, 'This order could not be found.') });
    });
    return () => controller.abort();
  }, [orderId, retry]);

  async function copy(label, value) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(label + ' copied.');
    } catch {
      setFeedback('Could not copy. You can select and copy the value manually.');
    }
  }

  return (
    <dialog className="orders-drawer" ref={dialog} aria-labelledby="order-drawer-title" onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <motion.div className="orders-drawer-content" initial={reduceMotion ? false : { opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
        <div className="orders-flex">
          <div><p className="eyebrow text-coffee">Order details</p><h2 id="order-drawer-title" className="orders-section-title mt-1">{orderId}</h2></div>
          <Button ref={closeButton} variant="secondary" aria-label="Close order details" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
        </div>
        {!order && !state.error && <LoadingOrders label="Loading order details" />}
        {state.error && <OrderIssue message={state.error} onRetry={() => { setState({}); setRetry((value) => value + 1); }} />}
        {order && <>
          <div className="my-4"><OrderStatusBadge status={order.status} /></div>
          <dl className="orders-fields orders-drawer-fields">
            <div><dt>Customer</dt><dd>{order.customer_name}</dd></div>
            <div><dt>Phone number</dt><dd>{order.customer_phone}</dd></div>
            <div><dt>Created</dt><dd>{formatOrderDate(order.created_at)}</dd></div>
            <div><dt>Order amount</dt><dd>{formatRupees(order.total)}</dd></div>
            <div><dt>Pincode</dt><dd>{order.pincode}</dd></div>
            <div><dt>Courier</dt><dd>{order.courier ?? 'Not assigned'}</dd></div>
            <div><dt>AWB</dt><dd>{order.awb ?? 'Not assigned'}</dd></div>
            <div><dt>Shipped</dt><dd>{formatOrderDate(order.shipped_at)}</dd></div>
            <div><dt>Delivered</dt><dd>{formatOrderDate(order.delivered_at)}</dd></div>
            <div className="col-span-full"><dt>Products</dt><dd>{order.items}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {[['Order ID', order.order_id], ['Phone number', order.customer_phone], ['AWB', order.awb]].filter(([, value]) => value).map(([label, value]) => (
              <Button key={label} variant="secondary" onClick={() => copy(label, value)}><Copy size={15} aria-hidden="true" />Copy {label}</Button>
            ))}
          </div>
          <p className="mt-2 text-sm text-coffee" role="status">{feedback}</p>
          <OrderTimeline order={order} />
        </>}
      </motion.div>
    </dialog>
  );
}
