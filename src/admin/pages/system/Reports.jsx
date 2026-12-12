// admin/pages/Reports.jsx
// -----------------------------------------------------------------------------
// Sales report for a period (7 / 30 / 90 days or custom dates): totals,
// daily chart, payment / status / method split, top categories and states,
// day-by-day table and CSV export.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import { downloadCsv } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { Button, Card, ErrorNote, PageHead, Skeleton, Tabs, Empty, useToast } from '../../components/ui.jsx';
import { AreaChart, HBars } from '../../components/charts.jsx';
import { inr, inrShort, ORDER_STATUS, PAYMENT_STATUS } from '../../lib/format.js';

export default function Reports() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const [days, setDays] = useState('30');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const qs = days === 'custom' ? `from=${from}&to=${to}` : `days=${days}`;
  const ready = days !== 'custom' || (from && to);
  const { data: r, loading, error, reload } = useApi(ready ? `/reports?${qs}` : null);

  const chart = (r?.daily ?? []).slice().reverse().map((d) => ({
    label: new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    value: d.paid, value2: d.booked, extra: `${d.orders} orders`,
  }));

  return (
    <>
      <PageHead title="Reports" sub="Sales, payments and where orders come from."
        actions={can('reports.export') && ready && <Button icon="download" onClick={() => downloadCsv(`/reports/export.csv?${qs}`, 'prakritik-report.csv').catch((e) => toast.error(e.message))}>Export CSV</Button>} />

      <div className="a-toolbar a-toolbar--bare">
        <Tabs value={days} onChange={setDays} items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'custom', label: 'Custom' }]} />
        {days === 'custom' && <>
          <input className="a-input a-input--sm" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <input className="a-input a-input--sm" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </>}
      </div>

      {error && <ErrorNote onRetry={reload}>{error}</ErrorNote>}
      {!r ? (loading ? <Skeleton h={300} /> : <Empty icon="reports" title="Pick dates" text="Choose a start and end date." />) : (
        <>
          <div className="a-kpis">
            {[
              ['Money received', inr(r.totals.paid), `${r.totals.paidOrders} paid orders`],
              ['Orders booked', inr(r.totals.booked), `${r.totals.orders} orders (not cancelled)`],
              ['Still to collect', inr(r.totals.pending), 'COD not delivered / unpaid'],
              ['GST in totals', inr(r.totals.gst), r.totals.refunds ? `Refunds ${inr(r.totals.refunds)}` : 'No refunds'],
            ].map(([l, v, s]) => (
              <div key={l} className="a-kpi"><span className="a-kpi__label">{l}</span><div className="a-kpi__value">{v}</div><small className="a-muted">{s}</small></div>
            ))}
          </div>

          <Card title="Daily sales" sub="Paid (solid) vs booked (dashed)">
            {chart.length ? <AreaChart data={chart} format={inrShort} label="Paid" label2="Booked" /> : <Empty icon="reports" title="No orders in this period" />}
          </Card>

          <div className="a-grid a-grid--3">
            <Card title="By payment">
              <HBars format={inr} rows={Object.entries(r.byPayment).map(([k, v]) => ({ label: PAYMENT_STATUS[k]?.label || k, value: v.value, sub: `${v.orders} orders` }))} />
            </Card>
            <Card title="By order status">
              <HBars format={(n) => n} rows={Object.entries(r.byStatus).map(([k, v]) => ({ label: ORDER_STATUS[k]?.label || k, value: v.orders, sub: inr(v.value) }))} />
            </Card>
            <Card title="COD vs online">
              <HBars format={inr} rows={Object.entries(r.byMethod).map(([k, v]) => ({ label: k === 'cod' ? 'Cash on Delivery' : 'Razorpay', value: v.value, sub: `${v.orders} orders` }))} />
            </Card>
          </div>

          <div className="a-grid a-grid--2">
            <Card title="Top categories" sub="Value of items sold">
              {r.byCategory.length ? <HBars format={inr} rows={r.byCategory.map((c) => ({ label: c.name, value: c.value, sub: `${c.units} units` }))} /> : <p className="a-muted">No sales yet.</p>}
            </Card>
            <Card title="Top states" sub="Where orders ship to">
              {r.byState.length ? <HBars format={inr} rows={r.byState.map((s) => ({ label: s.state, value: s.value, sub: `${s.orders} orders` }))} /> : <p className="a-muted">No sales yet.</p>}
            </Card>
          </div>

          <Card title="Day by day" pad={false}>
            {r.daily.length ? (
              <table className="a-table">
                <thead><tr><th>Date</th><th>Orders</th><th className="r">Booked</th><th className="r">Paid</th><th className="r">GST</th><th className="r">Refunds</th></tr></thead>
                <tbody>{r.daily.map((d) => <tr key={d.date}><td>{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</td><td>{d.orders}</td><td className="r">{inr(d.booked)}</td><td className="r a-strong">{inr(d.paid)}</td><td className="r">{inr(d.gst)}</td><td className="r">{d.refunds ? inr(d.refunds) : '—'}</td></tr>)}</tbody>
              </table>
            ) : <Empty icon="reports" title="No orders in this period" />}
          </Card>
        </>
      )}
    </>
  );
}
