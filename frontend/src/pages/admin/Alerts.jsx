import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, ChevronRight, CircleHelp, Clock, Flag, RefreshCw, Search, Truck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/common/Button.jsx';
import WorkspaceTabs from '../../components/common/WorkspaceTabs.jsx';
import OrderDetailsDrawer from '../../components/orders/OrderDetailsDrawer.jsx';
import { LoadingOrders, OrderIssue } from '../../components/orders/OrderRecords.jsx';
import { AlertPagination, AlertRecords } from '../../components/alerts/AlertRecords.jsx';
import { getAlertSummary, getDelayedShipments, getFlaggedCustomers, getUnknownShipmentDates } from '../../services/alertService.js';
import { alertCategories, alertError, alertPageParams, formatAlertReference } from '../../utils/alertUtils.js';
import { formatCount } from '../../utils/orderUtils.js';
import '../../styles/orders.css';
import '../../styles/alerts.css';

const defaultFilters = { q: '', sort: '', priority: '', page: 1 };
const loaders = { delayed: getDelayedShipments, customers: getFlaggedCustomers, unknown: getUnknownShipmentDates };

function AlertOverview({ summary, onSelect }) {
  const cards = [
    ['Delayed Shipments', summary.delayed_shipment_count, 'Undelivered orders past the shipment threshold', Truck, 'delayed'],
    ['Flagged Customers', summary.flagged_customer_count, 'Customers with repeated open tickets', Flag, 'customers'],
    ['High-Priority Alerts', summary.high_priority_count, summary.high_priority_shipment_count + ' shipment alerts · ' + summary.high_priority_customer_count + ' customer flags', AlertTriangle, 'high'],
    ['Unknown Shipment Dates', summary.unknown_shipment_count, 'Shipped orders missing a shipment timestamp', CircleHelp, 'unknown'],
  ];
  const active = summary.delayed_shipment_count + summary.flagged_customer_count;
  const BannerIcon = active ? BellRing : CheckCircle2;
  return <section aria-label="Alert overview" className="grid gap-3">
    <div className="alert-kpis">
      {cards.map(([label, count, description, Icon, key]) => (
        <button key={key} type="button" className={'alert-surface alert-kpi alert-kpi-' + key} onClick={() => {
          if (key === 'high') onSelect(summary.high_priority_shipment_count ? 'delayed' : 'customers', 'high');
          else onSelect(key, '');
        }}>
          <span className="alert-kpi-label"><Icon size={17} aria-hidden="true" />{label}</span>
          <strong className="alert-kpi-number">{formatCount(count)}</strong>
          <span className="text-xs text-muted">{description}</span>
        </button>
      ))}
    </div>
    <div className="attention-banner">
      <span className="attention-icon"><BannerIcon size={23} aria-hidden="true" /></span>
      <div>
        <h2 className="text-xl font-semibold">{active ? 'Some orders need a little extra care.' : 'No confirmed delays or repeat-ticket flags.'}</h2>
        {active > 0 && <p className="mt-1 text-sm text-sidebar-muted">Review shipment delays and repeated customer concerns.</p>}
        {summary.unknown_shipment_count > 0 && <button type="button" className="attention-link"
          onClick={() => onSelect('unknown', '')}>{formatCount(summary.unknown_shipment_count)} shipped {summary.unknown_shipment_count === 1 ? 'order needs' : 'orders need'} a shipment date check</button>}
      </div>
    </div>
  </section>;
}

function AlertFilters({ category, filters, onChange }) {
  const [draft, setDraft] = useState(filters.q);
  const customers = category === 'customers';
  return <div className="alert-controls">
    <form className="alert-search" onSubmit={(event) => { event.preventDefault(); onChange({ q: draft.trim(), page: 1 }); }}>
      <label htmlFor="alert-search-input">Search {customers ? 'customers' : 'shipments'}</label>
      <input id="alert-search-input" type="search" maxLength={120} autoComplete="off" value={draft}
        placeholder={customers ? 'Name or phone' : 'ID, name, phone, AWB'} onChange={(event) => setDraft(event.target.value)} />
      <Button type="submit"><Search size={16} aria-hidden="true" />Search</Button>
      {filters.q && <button type="button" className="alert-link col-span-full" onClick={() => {
        setDraft('');
        onChange({ q: '', page: 1 });
      }}>Clear search</button>}
    </form>
    {category !== 'unknown' && <label>Priority<select value={filters.priority} onChange={(event) => onChange({ priority: event.target.value, page: 1 })}>
      <option value="">All priorities</option><option value="high">High</option><option value="medium">Medium</option>
    </select></label>}
    <label>Sort by<select value={filters.sort || (category === 'delayed' ? 'asc' : 'desc')}
      onChange={(event) => onChange({ sort: event.target.value, page: 1 })}>
      {customers ? <><option value="desc">Most open tickets</option><option value="asc">Fewest open tickets</option></> :
        <><option value="asc">Oldest first</option><option value="desc">Newest first</option></>}
    </select></label>
  </div>;
}

function AlertRules({ summary }) {
  return <details className="alert-surface">
    <summary className="font-display text-xl font-semibold">How alerts are calculated</summary>
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
      <li>Delayed shipments are still marked shipped, remain undelivered, and have a known shipment time more than {summary.delay_days} days ago. High priority starts at {summary.high_delay_days} days.</li>
      <li>Customers are flagged at {summary.open_ticket_threshold} open tickets and become high priority at {summary.high_open_ticket_threshold}. Closed tickets are excluded from the threshold.</li>
      <li>Shipped orders missing the shipment timestamp appear separately because their shipment age cannot be calculated.</li>
      <li>The active reference is {formatAlertReference(summary.reference_at)} IST ({summary.reference_mode === 'demo' ? 'dataset demo time' : 'current-time snapshot'}). These are synthetic records, and one customer can be associated with more than one alert.</li>
    </ul>
  </details>;
}

export default function Alerts() {
  const navigate = useNavigate();
  const [url, setUrl] = useSearchParams();
  const requestedCategory = url.get('category');
  const category = Object.hasOwn(loaders, requestedCategory) ? requestedCategory : 'delayed';
  const [viewFilters, setViewFilters] = useState({});
  const filters = viewFilters[category] ?? defaultFilters;
  const [mode, setMode] = useState('demo');
  const [revision, setRevision] = useState(0);
  const [listRevision, setListRevision] = useState(0);
  const [summaryState, setSummary] = useState({});
  const [listState, setList] = useState({});
  const [lastRefresh, setLastRefresh] = useState(null);
  const lastRefreshRevision = useRef(-1);
  const summaryRequest = useRef(null);
  const listRequest = useRef(null);
  const tabFocus = useRef(null);
  const [orderId, setOrderId] = useState(null);
  const summary = summaryState.data;
  const list = listState.category === category ? listState : {};

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    summaryRequest.current = controller;
    getAlertSummary({ mode }, { signal }).then((data) => {
      if (!signal.aborted) setSummary({ data });
    }).catch((error) => {
      if (!signal.aborted) setSummary({ error: alertError(error) });
    });
    return () => controller.abort();
  }, [mode, revision]);

  useEffect(() => {
    if (!summary) return;
    const controller = new AbortController();
    const { signal } = controller;
    listRequest.current = controller;
    loaders[category](alertPageParams(summary, category, filters), { signal }).then((data) => {
      if (signal.aborted) return;
      if (data.total_pages > 0 && data.page > data.total_pages) {
        setViewFilters((current) => ({ ...current, [category]: { ...filters, page: data.total_pages } }));
        return;
      }
      setList({ data, category });
      if (lastRefreshRevision.current !== revision) {
        lastRefreshRevision.current = revision;
        setLastRefresh(new Date().toISOString());
      }
    }).catch((error) => {
      if (!signal.aborted) setList({ error: alertError(error), category });
    });
    return () => controller.abort();
  }, [summary, category, filters, listRevision, revision]);

  useEffect(() => {
    if (tabFocus.current === category) {
      document.getElementById('attention-tab-' + category)?.focus();
      tabFocus.current = null;
    }
  }, [category, listRevision]);

  function selectCategory(next, priority) {
    if (next === category && priority === undefined) return;
    listRequest.current?.abort();
    setList({});
    setViewFilters((current) => ({
      ...current, [next]: { ...defaultFilters, ...current[next], page: 1, ...(priority !== undefined ? { priority } : {}) },
    }));
    if (priority !== undefined) tabFocus.current = next;
    setUrl(next === 'delayed' ? {} : { category: next }, { replace: true });
    setListRevision((value) => value + 1);
  }

  function updateFilters(changes) {
    if (Object.keys(changes).every((key) => filters[key] === changes[key])) return;
    listRequest.current?.abort();
    setList({});
    setViewFilters((current) => ({ ...current, [category]: { ...filters, ...changes } }));
  }

  function refresh(nextMode = mode) {
    if (nextMode === mode && !summary && !summaryState.error) return;
    summaryRequest.current?.abort();
    listRequest.current?.abort();
    setSummary({});
    setList({});
    setMode(nextMode);
    setRevision((current) => current + 1);
  }

  const tabs = alertCategories.map(([key, name, count]) => [key, name + (summary ? ' · ' + formatCount(summary[count]) : '')]);
  return <div className="alerts-page">
    <header className="alert-hero">
      <nav className="flex flex-wrap items-center gap-1 text-xs text-coffee" aria-label="Breadcrumb">
        <Link to="/admin" className="underline">Admin Studio</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Alerts &amp; Flags</span>
      </nav>
      <div className="alert-flex mt-3">
        <div><p className="eyebrow text-coffee">Care beyond every order</p>
          <h1 className="alert-title">Attention Center<span className="text-coffee">.</span></h1>
          <p className="mt-2 text-sm text-muted">Stay ahead of delays and give every customer the care they deserve.</p></div>
        <BellRing size={57} strokeWidth={1.2} className="alert-hero-icon" aria-hidden="true" />
      </div>
      <div className="alert-flex mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="alert-mode">Reference mode<select value={mode} onChange={(event) => refresh(event.target.value)}>
            <option value="demo">Dataset demo time</option><option value="current">Current time</option>
          </select></label>
          <Button variant="secondary" disabled={(!summary && !summaryState.error) || Boolean(summary && !list.data && !list.error)}
            onClick={() => refresh()}><RefreshCw size={15} aria-hidden="true" />Refresh</Button>
        </div>
        <div className="text-xs text-muted" role="status">
          {summary && <p className="flex items-center gap-1"><Clock size={14} aria-hidden="true" />{formatAlertReference(summary.reference_at)} IST · {summary.reference_mode === 'demo' ? 'Demo' : 'Current-time snapshot'}</p>}
          <p>Synthetic dataset</p>
          {lastRefresh && <p>Last successful refresh {formatAlertReference(lastRefresh)} IST</p>}
        </div>
      </div>
    </header>
    {summary ? <AlertOverview summary={summary} onSelect={selectCategory} /> : summaryState.error ?
      <OrderIssue message={summaryState.error} onRetry={() => refresh()} /> : <LoadingOrders label="Loading alert summary" />}
    <section className="alert-surface" aria-labelledby="alert-register">
      <h2 id="alert-register" className="text-2xl font-semibold">Alert register</h2>
      <WorkspaceTabs tabs={tabs} active={category} onSelect={selectCategory} label="Alert categories" prefix="attention-" className="alert-tabs" />
      {alertCategories.map(([key]) => <div key={key} id={'attention-panel-' + key} role="tabpanel"
        aria-labelledby={'attention-tab-' + key} hidden={key !== category}>
        {key === category && <>
          {category === 'unknown' && <p className="alert-note">Shipment age cannot be calculated because the shipment timestamp is unavailable.</p>}
          <AlertFilters key={category} category={category} filters={filters} onChange={updateFilters} />
          {(list.error || summaryState.error) ? <OrderIssue message={list.error ?? 'Alert records require an available alert summary.'}
            onRetry={() => { if (list.error) { setList({}); setListRevision((value) => value + 1); } else refresh(); }} /> :
            list.data ? <>
              {list.data.items.length ? <AlertRecords category={category} records={list.data.items}
                onOrder={setOrderId} onHistory={(phone) => navigate('/admin/orders', { state: { ticketCustomerPhone: phone } })}
                onTickets={(phone) => navigate('/admin/tickets', { state: { alertCustomerPhone: phone } })} /> :
                <p className="alert-note" role="status">No records match this alert category and filters.</p>}
              <AlertPagination result={list.data} onPage={(page) => updateFilters({ page })} />
            </> : <LoadingOrders label="Loading alert records" />}
        </>}
      </div>)}
    </section>
    {summary && <AlertRules summary={summary} />}
    {orderId && <OrderDetailsDrawer key={orderId} orderId={orderId} onClose={() => setOrderId(null)} />}
  </div>;
}
