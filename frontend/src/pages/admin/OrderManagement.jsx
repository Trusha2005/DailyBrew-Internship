import { useEffect, useRef, useState } from 'react';
import { ChevronRight, PackageSearch, RefreshCw, Search } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button.jsx';
import OrderOverview from '../../components/orders/OrderOverview.jsx';
import { CustomerSearchResult, LoadingOrders, OrderIssue, OrdersTable } from '../../components/orders/OrderRecords.jsx';
import OrderDetailsDrawer from '../../components/orders/OrderDetailsDrawer.jsx';
import { getCustomerOrders, getOrders, getOrderSummary, searchOrders } from '../../services/orderService.js';
import { orderError, sortOptions, validateSearch } from '../../utils/orderUtils.js';
import '../../styles/orders.css';

export default function OrderManagement() {
  const { pathname, state: routeState } = useLocation();
  const navigate = useNavigate();
  const [summary, setSummary] = useState({});
  const [listing, setListing] = useState({});
  const [summaryVersion, setSummaryVersion] = useState(0);
  const [listVersion, setListVersion] = useState(0);
  const [settings, setSettings] = useState({ page: 1, pageSize: 20, status: '', sort: 'newest' });
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('auto');
  const [result, setResult] = useState({});
  const [orderId, setOrderId] = useState(null);
  const activeSearch = useRef(null);
  const listRequest = useRef(null);
  const input = useRef(null);
  const resultRegion = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getOrderSummary({ signal }).then((data) => {
      if (!signal.aborted) setSummary({ data });
    }).catch((error) => {
      if (!signal.aborted) setSummary({ error: orderError(error) });
    });
    return () => controller.abort();
  }, [summaryVersion]);

  useEffect(() => {
    const controller = new AbortController();
    listRequest.current = controller;
    const { signal } = controller;
    const [sort_by, sort_order] = sortOptions[settings.sort];
    getOrders({ page: settings.page, page_size: settings.pageSize, status: settings.status || undefined, sort_by, sort_order }, { signal })
      .then((data) => {
        if (!signal.aborted) setListing({ data });
      }).catch((error) => {
        if (!signal.aborted) setListing({ error: orderError(error) });
      });
    return () => controller.abort();
  }, [settings, listVersion]);

  useEffect(() => () => activeSearch.current?.abort(), []);

  useEffect(() => {
    if (result.focus) resultRegion.current?.focus();
  }, [result]);

  function reloadList() {
    listRequest.current?.abort();
    setListing({});
    setListVersion((version) => version + 1);
  }

  function refresh() {
    setSummary({});
    setSummaryVersion((version) => version + 1);
    reloadList();
  }

  function updateSettings(changes) {
    if (Object.keys(changes).every((key) => settings[key] === changes[key])) return;
    listRequest.current?.abort();
    setListing({});
    setSettings((previous) => ({ ...previous, ...changes }));
  }

  async function runSearch(value, type, fromTable = false) {
    if (activeSearch.current && !fromTable) return;
    const identifier = value.trim();
    const validation = validateSearch(identifier, type);
    if (validation) {
      setResult({ error: validation });
      input.current?.focus();
      return;
    }
    activeSearch.current?.abort();
    const controller = new AbortController();
    activeSearch.current = controller;
    const { signal } = controller;
    setResult({ loading: true });
    try {
      const data = fromTable ? await getCustomerOrders(identifier, { signal }) : await searchOrders(identifier, type, { signal });
      if (!signal.aborted) setResult({ data, focus: fromTable });
    } catch (error) {
      if (!signal.aborted) setResult({ error: orderError(error, 'No order or customer matched that identifier.'), focus: fromTable });
    } finally {
      if (activeSearch.current === controller) activeSearch.current = null;
    }
  }

  function clearSearch() {
    activeSearch.current?.abort();
    activeSearch.current = null;
    setQuery('');
    setResult({});
    input.current.focus();
  }

  function openCustomer(phone) {
    setQuery(phone);
    setSearchType('phone');
    runSearch(phone, 'phone', true);
  }

  useEffect(() => {
    if (!routeState?.ticketCustomerPhone) return;
    openCustomer(routeState.ticketCustomerPhone);
    navigate(pathname, { replace: true, state: null });
  }, [routeState, pathname, navigate]);

  const dataState = summary.data ? 'Order summary loaded' : summary.error ? 'Order summary unavailable' : 'Loading order summary';
  return (
    <div className="orders-page">
      <header className="orders-hero">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-coffee">
          <Link to="/admin" className="underline">Admin Studio</Link><ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Order Management</span>
        </nav>
        <div className="orders-flex mt-4">
          <div className="min-w-0">
            <p className="eyebrow text-coffee">Every order tells a story</p>
            <h1 className="orders-title">Order Management<span className="text-coffee">.</span></h1>
            <p className="mt-2 text-sm text-muted">Track every brew, from our doorstep to theirs.</p>
          </div>
          <PackageSearch className="orders-hero-icon" size={74} strokeWidth={1.05} aria-hidden="true" />
        </div>
        <div className="orders-flex mt-4">
          <p className="orders-data-state" role="status" data-state={summary.data ? 'ready' : summary.error ? 'error' : 'loading'}>
            <span aria-hidden="true" />{dataState}
          </p>
          <Button variant="secondary" onClick={refresh} disabled={!summary.data && !summary.error}>
            <RefreshCw size={15} aria-hidden="true" />Refresh
          </Button>
        </div>
      </header>

      <section className="orders-surface orders-search" aria-labelledby="order-search-title">
        <h2 id="order-search-title" className="orders-section-title">Find an order.</h2>
        <p className="text-sm text-muted">Find any order and view the customer's complete journey.</p>
        <form className="orders-search-form" onSubmit={(event) => { event.preventDefault(); runSearch(query, searchType); }}>
          <label>Search type <select value={searchType} onChange={(event) => setSearchType(event.target.value)}>
            <option value="auto">Auto detect</option><option value="phone">Phone number</option>
            <option value="order_id">Order ID</option><option value="awb">AWB number</option>
          </select></label>
          <label>Search identifier <input ref={input} value={query} inputMode={searchType === 'phone' ? 'numeric' : 'search'}
            maxLength={128} autoComplete="off" placeholder="Search phone number, order ID or AWB..."
            onChange={(event) => setQuery(event.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={Boolean(result.loading)}><Search size={16} aria-hidden="true" />Search</Button>
            <Button variant="secondary" onClick={clearSearch} disabled={!query && !result.data && !result.error && !result.loading}>Clear</Button>
          </div>
        </form>
      </section>
      {(result.loading || result.error || result.data) && <div ref={resultRegion} tabIndex={-1} role="region" aria-label="Order search result">
        {result.loading && <LoadingOrders label="Searching orders" />}
        {result.error && <OrderIssue message={result.error} />}
        {result.data && <CustomerSearchResult result={result.data} onOpen={setOrderId} />}
      </div>}
      <div className="orders-overview-block">
        {summary.data ? <OrderOverview summary={summary.data} /> : summary.error ?
          <OrderIssue message={summary.error} onRetry={refresh} /> : <LoadingOrders label="Loading order overview" />}
      </div>
      <OrdersTable settings={settings} state={listing} summary={summary.data}
        onSettings={updateSettings} onRetry={reloadList} onOpen={setOrderId} onCustomer={openCustomer} />
      {orderId && <OrderDetailsDrawer key={orderId} orderId={orderId} onClose={() => setOrderId(null)} />}
    </div>
  );
}
