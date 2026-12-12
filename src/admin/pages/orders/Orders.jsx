// admin/pages/Orders.jsx
// -----------------------------------------------------------------------------
// Orders list: status tabs with counts, search (order no., name, email, phone,
// AWB), payment + method + date filters, pagination, CSV export, and quick
// actions on each row (confirm / view). Filters live in the URL, so a filtered
// view can be bookmarked or shared, and Back works.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { adminApi, downloadCsv } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { Button, Card, PageHead, Pagination, PayBadge, SearchInput, StatusBadge, Tabs, TableSkeleton, Empty, ErrorNote, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { inr, ago, date, ORDER_STATUS } from '../../lib/format.js';

const TABS = ['', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'awaiting_payment'];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAdminAuth();
  const [q, setQ] = useState(params.get('q') || '');
  const dq = useDebounced(q);
  const [busyId, setBusyId] = useState(null);

  const status = params.get('status') || '';
  const payment = params.get('payment') || '';
  const method = params.get('method') || '';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const page = Number(params.get('page')) || 1;

  /* Change URL filters (page goes back to 1 unless set). */
  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const qs = new URLSearchParams({ status, payment, method, from, to, q: dq, page: String(page) });
  [...qs.keys()].forEach((k) => !qs.get(k) && qs.delete(k));
  const { data, loading, error, reload } = useApi(`/orders?${qs}`);

  const counts = data?.counts ?? {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  /* One-click confirm for new orders (AJAX, row updates in place). */
  const confirmOrder = async (o) => {
    setBusyId(o.id);
    try {
      await adminApi(`/orders/${o.id}/status`, { method: 'PATCH', body: { status: 'confirmed' } });
      toast(`${o.orderNumber} confirmed`);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const x = new URLSearchParams(qs);
    x.delete('page');
    downloadCsv(`/orders/export.csv?${x}`, `prakritik-orders-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast.error(e.message));
  };

  return (
    <>
      <PageHead
        title="Orders"
        sub="Confirm, pack and ship orders. Click any order for payment and Shiprocket actions."
        actions={can('orders.export') && <Button icon="download" onClick={exportCsv}>Export CSV</Button>}
      />

      <Tabs
        value={status}
        onChange={(v) => set({ status: v })}
        items={TABS.map((t) => ({ value: t, label: t ? ORDER_STATUS[t].label : 'All', count: t ? counts[t] || 0 : all }))}
      />

      <Card pad={false}>
        <div className="a-toolbar">
          <SearchInput value={q} onChange={(v) => { setQ(v); set({ q: v }); }} placeholder="Order no., name, email, phone or AWB" />
          <select className="a-input a-input--sm" value={payment} onChange={(e) => set({ payment: e.target.value })} aria-label="Payment status">
            <option value="">Any payment</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="refunded">Refunded</option><option value="partially_refunded">Part refunded</option>
          </select>
          <select className="a-input a-input--sm" value={method} onChange={(e) => set({ method: e.target.value })} aria-label="Payment method">
            <option value="">COD + online</option><option value="cod">Cash on Delivery</option><option value="razorpay">Razorpay</option>
          </select>
          <input className="a-input a-input--sm" type="date" value={from} onChange={(e) => set({ from: e.target.value })} aria-label="From date" />
          <input className="a-input a-input--sm" type="date" value={to} onChange={(e) => set({ to: e.target.value })} aria-label="To date" />
          {(payment || method || from || to || q) && <Button size="sm" onClick={() => { setQ(''); set({ payment: '', method: '', from: '', to: '', q: '' }); }}>Clear</Button>}
        </div>

        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={6} /> : data?.items.length === 0 ? (
          <Empty icon="orders" title="No orders here" text={q || payment || method || from ? 'Try clearing the filters.' : 'Orders appear here as soon as customers check out.'} />
        ) : data && (
          <div className={`a-tablewrap${loading ? ' is-loading' : ''}`}>
            <table className="a-table a-table--hover">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Items</th><th>Status</th><th>Payment</th><th className="r">Total</th><th className="r">Actions</th></tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id} onClick={() => navigate(`/admin/orders/${o.id}`)}>
                    <td>
                      <span className="a-cellimg">
                        {o.firstImg ? <img src={o.firstImg} alt="" /> : <span className="a-thumb" />}
                        <span><b className="a-strong">{o.orderNumber}</b><small title={date(o.createdAt)}>{ago(o.createdAt)}</small></span>
                      </span>
                    </td>
                    <td>{o.name}<small>{o.phone} · {o.city}</small></td>
                    <td>{o.items}</td>
                    <td><StatusBadge status={o.status} />{o.awb && <small className="a-mono">AWB {o.awb}</small>}</td>
                    <td><PayBadge status={o.payment} /><small>{o.method === 'cod' ? 'COD' : 'Razorpay'}</small></td>
                    <td className="r a-strong">{inr(o.total)}</td>
                    <td className="r" onClick={(e) => e.stopPropagation()}>
                      <span className="a-rowactions">
                        {o.status === 'placed' && can('orders.update_status') && (
                          <Button size="sm" tone="soft" icon="check" loading={busyId === o.id} onClick={() => confirmOrder(o)}>Confirm</Button>
                        )}
                        <Link className="a-iconbtn" to={`/admin/orders/${o.id}`} aria-label={`Open ${o.orderNumber}`}><Icon name="chevron" /></Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={(p) => set({ page: String(p) })} />
      </Card>
    </>
  );
}
