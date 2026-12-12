// admin/pages/Dashboard.jsx
// -----------------------------------------------------------------------------
// Overview: greeting, KPI cards with trend vs previous period, revenue chart,
// order pipeline, payment split, recent orders, best sellers, low stock and
// inbox. One AJAX call (GET /api/admin/dashboard?days=N); the period switch
// re-fetches without reloading the page.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../hooks/useApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, StatusBadge, PayBadge, Tabs, Skeleton, ErrorNote, Empty, Button } from '../../components/ui.jsx';
import { AreaChart, Sparkline, Donut } from '../../components/charts.jsx';
import { inr, inrShort, ago, ORDER_STATUS } from '../../lib/format.js';
import { FoldedTextiles } from '../../../components/art/CraftArt.jsx';

const PERIODS = [{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }];

/* Greeting by the clock. */
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

/* "+12%" pill (green up, red down). */
const Trend = ({ v }) => (v === null || v === undefined ? <span className="a-trend a-trend--flat">new</span>
  : <span className={`a-trend ${v >= 0 ? 'a-trend--up' : 'a-trend--down'}`}><Icon name={v >= 0 ? 'up' : 'down'} size={12} />{Math.abs(v)}%</span>);

function Kpi({ label, value, trend, sub, spark, to }) {
  const body = (
    <>
      <div className="a-kpi__top"><span className="a-kpi__label">{label}</span>{trend !== undefined && <Trend v={trend} />}</div>
      <div className="a-kpi__value">{value}</div>
      <div className="a-kpi__foot"><small>{sub}</small>{spark && <Sparkline values={spark} />}</div>
    </>
  );
  return to ? <Link to={to} className="a-kpi">{body}</Link> : <div className="a-kpi">{body}</div>;
}

const PIPE = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const { staff, can } = useAdminAuth();
  const { data: d, loading, error, reload } = useApi(`/dashboard?days=${days}`);

  const series = d?.series ?? [];
  const chart = series.map((s) => ({
    label: new Date(s.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    short: new Date(s.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    value: s.revenue,
    value2: s.booked,
    extra: `${s.orders} order${s.orders === 1 ? '' : 's'}`,
  }));
  const pay = d?.payments ?? {};
  const pipeTotal = PIPE.reduce((n, k) => n + (d?.pipeline?.[k] || 0), 0);

  return (
    <div className="a-dash">
      {/* Greeting */}
      <section className="a-hello">
        <div>
          <p className="a-hello__date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{hello()}, <span className="a-hello__cap" aria-hidden="true"><FoldedTextiles /></span><span className="a-hello__name">{staff?.name?.split(' ')[0]}</span></h1>
          <p className="a-muted">
            {d ? <>You have <b>{d.pipeline?.placed || 0} new order{d.pipeline?.placed === 1 ? '' : 's'}</b> to confirm{d.inbox.quotes + d.inbox.messages ? <> and <b>{d.inbox.quotes + d.inbox.messages} enquir{d.inbox.quotes + d.inbox.messages === 1 ? 'y' : 'ies'}</b> waiting</> : null}.</> : 'Loading today’s numbers…'}
          </p>
        </div>
        <div className="a-hello__actions">
          <Tabs value={days} onChange={setDays} items={PERIODS} />
          {can('products.create') && <Link className="a-btn a-btn--primary" to="/admin/products/new"><Icon name="plus" size={16} /><span>Add product</span></Link>}
        </div>
      </section>

      {error && <ErrorNote onRetry={reload}>{error}</ErrorNote>}

      {/* KPI row */}
      <div className="a-kpis">
        {!d && loading ? Array.from({ length: 4 }, (_, i) => <div key={i} className="a-kpi"><Skeleton h={14} w="50%" /><Skeleton h={30} w="70%" /><Skeleton h={12} w="40%" /></div>) : d && (
          <>
            <Kpi label="Revenue" value={inr(d.kpis.revenue.value)} trend={d.kpis.revenue.change} sub={`Paid, last ${days} days`} spark={series.map((s) => s.revenue)} to="/admin/reports" />
            <Kpi label="Orders" value={d.kpis.orders.value} trend={d.kpis.orders.change} sub={`Booked ${inr(d.kpis.bookedValue)}`} spark={series.map((s) => s.orders)} to="/admin/orders" />
            <Kpi label="Avg. order value" value={inr(d.kpis.aov.value)} trend={d.kpis.aov.change} sub="Paid orders" />
            <Kpi label="Customers" value={d.kpis.customers.value} trend={d.kpis.customers.change} sub={`${d.kpis.customers.new} new in period`} to="/admin/customers" />
          </>
        )}
      </div>

      <div className="a-grid a-grid--main">
        {/* Revenue chart */}
        <Card title="Revenue" sub="Money received (solid) vs value of orders booked (dashed)">
          {d ? <AreaChart data={chart} format={inrShort} label="Paid" label2="Booked" /> : <Skeleton h={240} />}
        </Card>

        {/* Pipeline */}
        <Card title="Order pipeline" sub="All open orders by stage" action={<Link className="a-link" to="/admin/orders">Manage</Link>}>
          {d ? (
            <div className="a-pipe">
              {PIPE.map((k) => {
                const n = d.pipeline?.[k] || 0;
                return (
                  <Link key={k} to={`/admin/orders?status=${k}`} className="a-pipe__row">
                    <span className={`a-dot a-dot--${ORDER_STATUS[k].tone}`} />
                    <span className="a-pipe__label">{ORDER_STATUS[k].label}</span>
                    <span className="a-pipe__bar"><i style={{ width: `${pipeTotal ? (n / pipeTotal) * 100 : 0}%` }} /></span>
                    <b>{n}</b>
                  </Link>
                );
              })}
              <p className="a-pipe__foot">{d.pipeline?.cancelled || 0} cancelled · {d.pipeline?.awaiting_payment || 0} awaiting payment</p>
            </div>
          ) : <Skeleton h={200} />}
        </Card>
      </div>

      <div className="a-grid a-grid--3">
        {/* Recent orders */}
        <Card title="Recent orders" action={<Link className="a-link" to="/admin/orders">View all</Link>} className="a-span-2" pad={false}>
          {d?.recentOrders?.length ? (
            <table className="a-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
              <tbody>
                {d.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="a-strong" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link><small>{ago(o.createdAt)}</small></td>
                    <td>{o.name}<small>{o.email}</small></td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><PayBadge status={o.payment} /><small>{o.method === 'cod' ? 'COD' : 'Razorpay'}</small></td>
                    <td className="r a-strong">{inr(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : d ? <Empty icon="orders" title="No orders yet" text="New orders will show up here the moment they’re placed." /> : <div className="a-pad"><Skeleton h={180} /></div>}
        </Card>

        {/* Payments donut */}
        <Card title="Payments" sub={`Orders in the last ${days} days`}>
          {d ? (
            <div className="a-paysplit">
              <Donut parts={[
                { label: 'Paid', value: pay.paid?.count || 0, color: 'var(--a-ok)' },
                { label: 'Pending', value: pay.pending?.count || 0, color: 'var(--a-warn)' },
                { label: 'Failed', value: pay.failed?.count || 0, color: 'var(--a-bad)' },
                { label: 'Refunded', value: (pay.refunded?.count || 0) + (pay.partially_refunded?.count || 0), color: 'var(--a-muted-c)' },
              ]} />
              <ul className="a-legend">
                <li><i style={{ background: 'var(--a-ok)' }} />Paid <b>{pay.paid?.count || 0}</b></li>
                <li><i style={{ background: 'var(--a-warn)' }} />Pending <b>{pay.pending?.count || 0}</b></li>
                <li><i style={{ background: 'var(--a-bad)' }} />Failed <b>{pay.failed?.count || 0}</b></li>
                <li><i style={{ background: 'var(--a-muted-c)' }} />Refunded <b>{(pay.refunded?.count || 0) + (pay.partially_refunded?.count || 0)}</b></li>
              </ul>
            </div>
          ) : <Skeleton h={160} />}
        </Card>
      </div>

      <div className="a-grid a-grid--3">
        <Card title="Best sellers" sub={`Units sold, last ${days} days`} pad={false}>
          {d?.topProducts?.length ? (
            <ul className="a-rank">
              {d.topProducts.map((p, i) => (
                <li key={p.slug}>
                  <span className="a-rank__n">{i + 1}</span>
                  {p.img ? <img src={p.img} alt="" /> : <span className="a-thumb" />}
                  <span className="a-rank__name">{p.name}<small>{inr(p.sales)}</small></span>
                  <b>{p.units}</b>
                </li>
              ))}
            </ul>
          ) : <Empty icon="reports" title="No sales yet" text="Best sellers appear after the first orders." />}
        </Card>

        <Card title="Low stock" sub="At or below their alert level" action={<Link className="a-link" to="/admin/products?stock=low">See all</Link>} pad={false}>
          {d?.lowStock?.length ? (
            <ul className="a-rank">
              {d.lowStock.map((p) => (
                <li key={p.id}>
                  {p.img ? <img src={p.img} alt="" /> : <span className="a-thumb" />}
                  <Link to={`/admin/products/${p.id}`} className="a-rank__name">{p.name}<small>Alert at {p.lowStockAt}</small></Link>
                  <b className={p.stock === 0 ? 'a-text-bad' : 'a-text-warn'}>{p.stock}</b>
                </li>
              ))}
            </ul>
          ) : <Empty icon="check" title="Stock looks healthy" text={d ? `${d.kpis.products.value} products live, none running low.` : ''} />}
        </Card>

        <Card title="Inbox" sub="Customers waiting for a reply">
          {d ? (
            <div className="a-inbox">
              <Link to="/admin/enquiries?tab=quotes" className="a-inbox__tile"><Icon name="enquiries" /><b>{d.inbox.quotes}</b><span>New corporate quotes</span></Link>
              <Link to="/admin/enquiries?tab=messages" className="a-inbox__tile"><Icon name="mail" /><b>{d.inbox.messages}</b><span>Open contact messages</span></Link>
              {can('settings.view') && <Link to="/admin/settings/payments" className="a-inbox__cta"><Button size="sm" icon="settings">Payments & shipping setup</Button></Link>}
            </div>
          ) : <Skeleton h={160} />}
        </Card>
      </div>
    </div>
  );
}
