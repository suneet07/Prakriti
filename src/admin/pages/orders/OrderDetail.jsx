// admin/pages/OrderDetail.jsx
// -----------------------------------------------------------------------------
// One order, with everything staff need to fulfil it:
//   - move it through the pipeline (Confirm > Packed > Shipped > Delivered)
//   - Payment card: Razorpay live details, refund (full / part), COD "mark paid"
//   - Shipping card: the Shiprocket flow step by step
//       package size > create shipment > pick courier (rates) > AWB >
//       schedule pickup > label / manifest > live tracking
//   - edit delivery address, internal notes, full timeline
//   - print a GST tax invoice
// Every button is an AJAX call; the page updates in place from the answer.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, ErrorNote, Field, Modal, PayBadge, Skeleton, StatusBadge, useConfirm, useToast } from '../../components/ui.jsx';
import { inr, dateTime, date, ORDER_STATUS } from '../../lib/format.js';

/* Label for the "move to" buttons. */
const MOVE_LABEL = { placed: 'Mark as placed', confirmed: 'Confirm order', packed: 'Mark packed', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel order', returned: 'Mark returned' };

export default function OrderDetail() {
  const { id } = useParams();
  const { data, loading, error, reload, setData } = useApi(`/orders/${id}`);
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState('');
  const [statusModal, setStatusModal] = useState(null); // target status needing a note
  const [note, setNote] = useState('');

  const order = data?.order;

  /** Run an AJAX action and replace the order with the answer. */
  const act = async (key, path, { method = 'POST', body, ok } = {}) => {
    setBusy(key);
    try {
      const d = await adminApi(`/orders/${order.id}${path}`, { method, body });
      if (d.order) setData((old) => ({ ...old, order: d.order }));
      if (ok) toast(typeof ok === 'function' ? ok(d) : ok);
      return d;
    } catch (e) {
      toast.error(e.message);
      return null;
    } finally {
      setBusy('');
    }
  };

  const move = async (status) => {
    if (status === 'cancelled' || status === 'returned') {
      const yes = await confirm({ title: `${MOVE_LABEL[status]}?`, text: status === 'cancelled' ? 'The items go back into stock. If the customer paid online, refund them from the Payment card.' : 'The items go back into stock.', confirmLabel: MOVE_LABEL[status] });
      if (!yes) return;
    }
    setStatusModal(null);
    await act(`status-${status}`, '/status', { method: 'PATCH', body: { status, note }, ok: `Order is now ${ORDER_STATUS[status].label.toLowerCase()}` });
    setNote('');
  };

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (!order) return <div className="a-grid a-grid--detail"><Skeleton h={320} /><Skeleton h={320} /></div>;

  return (
    <div className="a-order">
      {/* Header */}
      <div className="a-pagehead">
        <div>
          <Link to="/admin/orders" className="a-back"><Icon name="back" size={16} /> Orders</Link>
          <h1 className="a-order__title">{order.orderNumber} <StatusBadge status={order.status} /> <PayBadge status={order.payment.status} /></h1>
          <p>Placed {dateTime(order.createdAt)} · {order.items.reduce((n, i) => n + i.qty, 0)} item(s) · {order.payment.method === 'cod' ? 'Cash on Delivery' : 'Paid online (Razorpay)'}</p>
        </div>
        <div className="a-pagehead__actions">
          <Button icon="printer" onClick={() => window.print()}>Invoice</Button>
          {can('orders.update_status') && order.nextStatuses.filter((s) => !['cancelled', 'returned'].includes(s)).slice(0, 2).map((s, i) => (
            <Button key={s} tone={i === 0 ? 'primary' : 'ghost'} icon="check" loading={busy === `status-${s}`} onClick={() => move(s)}>{MOVE_LABEL[s]}</Button>
          ))}
          {can('orders.update_status') && order.nextStatuses.some((s) => ['cancelled', 'returned'].includes(s)) && (
            <Button tone="danger-ghost" onClick={() => move(order.nextStatuses.includes('cancelled') ? 'cancelled' : 'returned')}>{order.nextStatuses.includes('cancelled') ? 'Cancel' : 'Return'}</Button>
          )}
          {can('orders.update_status') && order.nextStatuses.length > 0 && (
            <Button icon="edit" onClick={() => setStatusModal(order.nextStatuses[0])} aria-label="Change status with a note" />
          )}
        </div>
      </div>

      {/* Progress */}
      <Progress order={order} />

      <div className="a-grid a-grid--detail">
        <div className="a-stack">
          <ItemsCard order={order} inv={data.invoice} />
          <ShippingCard order={order} act={act} busy={busy} can={can} defaults={data.defaultPackage} live={data.shiprocketLive} />
          <Timeline order={order} act={act} busy={busy} can={can} />
        </div>
        <div className="a-stack">
          <CustomerCard order={order} act={act} busy={busy} can={can} />
          <PaymentCard order={order} act={act} busy={busy} can={can} />
        </div>
      </div>

      {/* Status change with a note */}
      <Modal open={!!statusModal} onClose={() => setStatusModal(null)} title="Change status"
        footer={<><Button onClick={() => setStatusModal(null)}>Close</Button><Button tone="primary" onClick={() => move(statusModal)} loading={busy.startsWith('status')}>Save</Button></>}>
        <div className="a-form">
          <Field label="New status">
            <select className="a-input" value={statusModal || ''} onChange={(e) => setStatusModal(e.target.value)}>
              {order.nextStatuses.map((s) => <option key={s} value={s}>{ORDER_STATUS[s].label}</option>)}
            </select>
          </Field>
          <Field label="Note (shown in the order timeline)" hint="Optional, e.g. “Customer asked to deliver after 6 pm”">
            <input className="a-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </Field>
        </div>
      </Modal>

      <Invoice order={order} inv={data.invoice} />
    </div>
  );
}

/* ---------- Progress bar ---------- */
function Progress({ order }) {
  const steps = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];
  if (['cancelled', 'returned', 'awaiting_payment'].includes(order.status)) {
    return <div className={`a-note ${order.status === 'awaiting_payment' ? 'a-note--warn' : 'a-note--bad'}`}><Icon name="alert" /><span>{order.status === 'awaiting_payment' ? 'The customer has not finished paying online yet. Nothing to ship.' : `This order was ${ORDER_STATUS[order.status].label.toLowerCase()}.`}</span></div>;
  }
  const at = steps.indexOf(order.status);
  return (
    <ol className="a-progress">
      {steps.map((s, i) => {
        const when = [...order.history].reverse().find((h) => h.status === s)?.at;
        return (
          <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>
            <span className="a-progress__dot">{i <= at ? <Icon name="check" size={13} strokeWidth={2.4} /> : i + 1}</span>
            <b>{ORDER_STATUS[s].label}</b>
            <small>{when ? date(when) : ' '}</small>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Items ---------- */
function taxBreakdown(order, inv) {
  const gst = Number(order.gst) || 0;
  const mode = order.taxMode === 'exclusive' ? 'exclusive' : 'inclusive';
  const modeLabel = mode === 'exclusive' ? 'excl.' : 'incl.';
  const taxLabel = inv?.taxLabel || 'GST';
  const sameState = inv?.state && order.address?.state && inv.state.trim().toLowerCase() === order.address.state.trim().toLowerCase();
  const half = Math.round((gst / 2) * 100) / 100;
  return { gst, mode, modeLabel, taxLabel, sameState, cgst: half, sgst: Math.round((gst - half) * 100) / 100 };
}

function ItemsCard({ order, inv }) {
  const tax = taxBreakdown(order, inv);
  const shipLabel = order.shippingMethod === 'express' ? 'Express delivery' : 'Standard delivery';
  return (
    <Card title="Items" sub={`${order.items.length} product(s)`} pad={false}>
      <ul className="a-items">
        {order.items.map((it, i) => (
          <li key={i}>
            {it.img ? <img src={it.img} alt="" /> : <span className="a-thumb" />}
            <div>
              <b>{it.name}</b>
              <small>{it.slug} · {inr(it.price)} × {it.qty}</small>
              {it.personalization && (it.personalization.names || it.personalization.message) && (
                <p className="a-items__pers"><Icon name="sparkle" size={14} /> Personalise: {[it.personalization.names, it.personalization.message].filter(Boolean).join(' — ')}</p>
              )}
            </div>
            <b>{inr(it.price * it.qty)}</b>
          </li>
        ))}
      </ul>
      <dl className="a-totals">
        <div><dt>Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
        {order.discount > 0 && (
          <div className="a-text-ok">
            <dt>Discount {order.coupon?.code ? <span className="a-codechip">{order.coupon.code}</span> : null}</dt>
            <dd>−{inr(order.discount)}</dd>
          </div>
        )}
        <div><dt>{shipLabel}</dt><dd>{order.shipping ? inr(order.shipping) : 'Free'}</dd></div>
        {order.codFee > 0 && <div><dt>COD handling fee</dt><dd>{inr(order.codFee)}</dd></div>}
        {tax.gst > 0 && (tax.sameState ? (
          <>
            <div><dt>CGST ({tax.modeLabel})</dt><dd>{inr(tax.cgst)}</dd></div>
            <div><dt>SGST ({tax.modeLabel})</dt><dd>{inr(tax.sgst)}</dd></div>
          </>
        ) : (
          <div><dt>IGST ({tax.modeLabel})</dt><dd>{inr(tax.gst)}</dd></div>
        ))}
        <div className="a-totals__grand"><dt>Total</dt><dd>{inr(order.total)}</dd></div>
        {order.payment.refundedAmount > 0 && <div className="a-text-bad"><dt>Refunded</dt><dd>−{inr(order.payment.refundedAmount)}</dd></div>}
      </dl>
      {order.note && <p className="a-items__note"><Icon name="enquiries" size={14} /> Customer note: “{order.note}”</p>}
    </Card>
  );
}

/* ---------- Customer + address ---------- */
function CustomerCard({ order, act, busy, can }) {
  const [edit, setEdit] = useState(false);
  const [a, setA] = useState(order.address);
  useEffect(() => setA(order.address), [order.address]);
  const save = async () => { const d = await act('address', '/address', { method: 'PATCH', body: { address: a }, ok: 'Address updated' }); if (d) setEdit(false); };
  const addr = order.address;
  return (
    <Card title="Customer" action={can('orders.update') && !order.shipment?.awb && <Button size="sm" icon="edit" onClick={() => setEdit(true)}>Edit address</Button>}>
      <div className="a-cust">
        <b>{order.contact.name}</b>
        <a href={`mailto:${order.contact.email}`}><Icon name="mail" size={14} />{order.contact.email}</a>
        <a href={`tel:+91${order.contact.phone}`}><Icon name="phone" size={14} />+91 {order.contact.phone}</a>
        <a href={`https://wa.me/91${order.contact.phone}`} target="_blank" rel="noreferrer" className="a-link">WhatsApp the customer</a>
      </div>
      <div className="a-addr">
        <p className="a-eyebrow"><Icon name="pin" size={14} /> Delivery address</p>
        <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}<br />{addr.city}, {addr.state} – {addr.pincode}</p>
      </div>
      <Modal open={edit} onClose={() => setEdit(false)} title="Edit delivery address"
        footer={<><Button onClick={() => setEdit(false)}>Cancel</Button><Button tone="primary" loading={busy === 'address'} onClick={save}>Save address</Button></>}>
        <div className="a-form a-form--2">
          {[['line1', 'House / street'], ['line2', 'Area / landmark'], ['city', 'City'], ['state', 'State'], ['pincode', 'PIN code']].map(([k, l]) => (
            <Field key={k} label={l} className={k.startsWith('line') ? 'a-span-2' : ''}><input className="a-input" value={a[k] || ''} onChange={(e) => setA({ ...a, [k]: e.target.value })} /></Field>
          ))}
        </div>
      </Modal>
    </Card>
  );
}

/* ---------- Payment (Razorpay / COD) ---------- */
function PaymentCard({ order, act, busy, can }) {
  const confirm = useConfirm();
  const [live, setLive] = useState(null); // Razorpay payment details
  const [liveErr, setLiveErr] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refund, setRefund] = useState({ amount: '', reason: '' });
  const p = order.payment;
  const left = Math.round((order.total - (p.refundedAmount || 0)) * 100) / 100;
  const isRzp = p.method === 'razorpay';

  const loadLive = async () => {
    setLiveErr('');
    try { setLive((await adminApi(`/orders/${order.id}/payment`)).payment); } catch (e) { setLiveErr(e.message); }
  };

  const doRefund = async () => {
    const amount = Number(refund.amount) || left;
    const yes = await confirm({ title: `Refund ${inr(amount)}?`, text: `Razorpay sends ${inr(amount)} back to the customer's original payment method (usually 5-7 working days). This can't be undone.`, confirmLabel: 'Refund now' });
    if (!yes) return;
    const d = await act('refund', '/refund', { body: { amount, reason: refund.reason }, ok: `Refund of ${inr(amount)} started` });
    if (d) { setRefundOpen(false); setRefund({ amount: '', reason: '' }); setLive(null); }
  };

  return (
    <Card title="Payment" action={<PayBadge status={p.status} />}>
      <dl className="a-kv">
        <div><dt>Method</dt><dd>{isRzp ? <><Icon name="card" size={14} /> Razorpay (online)</> : <><Icon name="rupee" size={14} /> Cash on Delivery</>}</dd></div>
        <div><dt>Amount</dt><dd className="a-strong">{inr(order.total)}</dd></div>
        {p.paidAt && <div><dt>Paid on</dt><dd>{dateTime(p.paidAt)}</dd></div>}
        {p.razorpayOrderId && <div><dt>Razorpay order</dt><dd className="a-mono">{p.razorpayOrderId}</dd></div>}
        {p.razorpayPaymentId && <div><dt>Payment id</dt><dd className="a-mono">{p.razorpayPaymentId}</dd></div>}
      </dl>

      {live && (
        <dl className="a-kv a-kv--live">
          <div><dt>Razorpay status</dt><dd><Badge tone={live.status === 'captured' ? 'ok' : live.status === 'failed' ? 'bad' : 'warn'}>{live.status}</Badge></dd></div>
          <div><dt>Paid with</dt><dd>{live.method}{live.vpa ? ` · ${live.vpa}` : ''}{live.bank ? ` · ${live.bank}` : ''}{live.wallet ? ` · ${live.wallet}` : ''}{live.cardLast4 ? ` · ${live.cardNetwork} •••• ${live.cardLast4}` : ''}</dd></div>
          <div><dt>Razorpay fee + GST</dt><dd>{inr(live.fee)}</dd></div>
          {live.amountRefunded > 0 && <div><dt>Refunded (Razorpay)</dt><dd>{inr(live.amountRefunded)}</dd></div>}
          {live.errorDescription && <div><dt>Error</dt><dd className="a-text-bad">{live.errorDescription}</dd></div>}
        </dl>
      )}
      {liveErr && <p className="a-field__error">{liveErr}</p>}

      {p.refunds?.length > 0 && (
        <div className="a-refunds">
          <p className="a-eyebrow">Refunds</p>
          {p.refunds.map((r) => (
            <div key={r.refundId}><b>{inr(r.amount)}</b> <Badge tone={r.status === 'processed' ? 'ok' : r.status === 'failed' ? 'bad' : 'warn'} dot={false}>{r.status}</Badge><small>{dateTime(r.at)} · {r.by}{r.reason ? ` · ${r.reason}` : ''}</small></div>
          ))}
        </div>
      )}

      <div className="a-card__btns">
        {isRzp && p.razorpayPaymentId && can('payments.view') && <Button size="sm" icon="refresh" onClick={loadLive}>Razorpay details</Button>}
        {isRzp && ['paid', 'partially_refunded'].includes(p.status) && can('payments.refund') && (
          <Button size="sm" tone="danger-ghost" icon="rupee" onClick={() => { setRefund({ amount: String(left), reason: '' }); setRefundOpen(true); }}>Refund</Button>
        )}
        {!isRzp && p.status === 'pending' && order.status !== 'cancelled' && can('payments.mark_paid') && (
          <Button size="sm" tone="soft" icon="check" loading={busy === 'paid'} onClick={() => act('paid', '/mark-paid', { ok: 'Marked as paid' })}>Cash received</Button>
        )}
      </div>

      <Modal open={refundOpen} onClose={() => setRefundOpen(false)} title="Refund via Razorpay"
        footer={<><Button onClick={() => setRefundOpen(false)}>Cancel</Button><Button tone="danger" loading={busy === 'refund'} onClick={doRefund}>Refund</Button></>}>
        <div className="a-form">
          <Field label={`Amount (up to ${inr(left)})`} hint="Leave as is for a full refund, or lower it for a partial refund.">
            <input className="a-input" type="number" min="1" max={left} step="0.01" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} />
          </Field>
          <Field label="Reason (internal)"><input className="a-input" value={refund.reason} maxLength={200} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} placeholder="e.g. Damaged in transit" /></Field>
        </div>
      </Modal>
    </Card>
  );
}

/* ---------- Shipping (Shiprocket) ---------- */
function ShippingCard({ order, act, busy, can, defaults, live }) {
  const s = order.shipment && !order.shipment.cancelledAt ? order.shipment : null;
  const [pkg, setPkg] = useState(defaults || { weight: 0.5, length: 20, breadth: 15, height: 10 });
  const [couriers, setCouriers] = useState(null);
  const [courierErr, setCourierErr] = useState('');
  const [pick, setPick] = useState(null);
  const confirm = useConfirm();
  const toast = useToast();
  const manage = can('shipping.manage');
  const shippable = !['awaiting_payment', 'cancelled', 'returned', 'delivered'].includes(order.status);

  const loadCouriers = async () => {
    setCourierErr('');
    setCouriers(null);
    try {
      const d = await adminApi(`/orders/${order.id}/couriers`);
      setCouriers(d.couriers);
      setPick(d.couriers[0]?.id ?? null);
    } catch (e) { setCourierErr(e.message); }
  };
  useEffect(() => { if (s && !s.awb && manage) loadCouriers(); }, [s?.shipmentId, s?.awb]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPdf = async (kind) => {
    const d = await act(kind, `/${kind}`, {});
    if (d?.url) window.open(d.url, '_blank', 'noopener');
    else if (d?.mock) toast.info('Mock mode: Shiprocket makes the PDF once real credentials are set.');
  };

  const cancel = async () => {
    const yes = await confirm({ title: 'Cancel this shipment?', text: 'Shiprocket cancels the AWB. You can create a new shipment afterwards.', confirmLabel: 'Cancel shipment' });
    if (yes) act('cancel', '/shipment/cancel', { ok: 'Shipment cancelled' });
  };

  const step = !s ? 1 : !s.awb ? 2 : !s.pickupScheduledAt ? 3 : 4;

  return (
    <Card
      title={<span className="a-flex"><Icon name="truck" /> Shipping · Shiprocket</span>}
      sub={live ? 'Live Shiprocket account' : 'Mock mode: add Shiprocket keys in server/.env for real couriers'}
      action={!live && <Badge tone="warn">Mock</Badge>}
    >
      {!shippable && !s && <p className="a-muted">Nothing to ship for an order that is {ORDER_STATUS[order.status].label.toLowerCase()}.</p>}

      {(shippable || s) && (
        <ol className="a-ship">
          {/* 1. Package + create */}
          <li className={step > 1 ? 'is-done' : 'is-now'}>
            <span className="a-ship__n">{step > 1 ? <Icon name="check" size={13} strokeWidth={2.4} /> : 1}</span>
            <div>
              <b>Create shipment</b>
              {s ? <small>Shiprocket order {s.srOrderId} · shipment {s.shipmentId} · {s.package?.weight} kg, {s.package?.length}×{s.package?.breadth}×{s.package?.height} cm</small> : (
                manage ? (
                  <div className="a-ship__pkg">
                    {[['weight', 'Weight kg', 0.1], ['length', 'L cm', 1], ['breadth', 'B cm', 1], ['height', 'H cm', 1]].map(([k, l, st]) => (
                      <Field key={k} label={l}><input className="a-input a-input--sm" type="number" min={st} step={st} value={pkg[k]} onChange={(e) => setPkg({ ...pkg, [k]: e.target.value })} /></Field>
                    ))}
                    <Button tone="primary" size="sm" icon="box" loading={busy === 'create'} onClick={() => act('create', '/shipment', { body: pkg, ok: 'Shipment created on Shiprocket' })}>Create</Button>
                  </div>
                ) : <small>Waiting for the shipping team.</small>
              )}
            </div>
          </li>

          {/* 2. Courier + AWB */}
          <li className={step > 2 ? 'is-done' : step === 2 ? 'is-now' : ''}>
            <span className="a-ship__n">{step > 2 ? <Icon name="check" size={13} strokeWidth={2.4} /> : 2}</span>
            <div>
              <b>Choose courier & get AWB</b>
              {s?.awb ? <small>AWB <span className="a-mono">{s.awb}</span> · {s.courierName}</small> : step === 2 && manage && (
                <>
                  {courierErr && <p className="a-field__error">{courierErr}</p>}
                  {!couriers && !courierErr && <Skeleton h={60} />}
                  {couriers?.length === 0 && <p className="a-field__error">No courier serves PIN {order.address.pincode} for this order.</p>}
                  {couriers?.length > 0 && (
                    <div className="a-couriers" role="radiogroup">
                      {couriers.slice(0, 6).map((c) => (
                        <label key={c.id} className={pick === c.id ? 'is-on' : ''}>
                          <input type="radio" name="courier" checked={pick === c.id} onChange={() => setPick(c.id)} />
                          <span><b>{c.name}</b><small>{c.etd}{c.rating ? ` · ★ ${c.rating}` : ''}{c.cod ? ' · COD' : ''}</small></span>
                          <em>{inr(c.rate)}</em>
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="a-card__btns">
                    <Button tone="primary" size="sm" loading={busy === 'awb'} disabled={!couriers?.length} onClick={() => act('awb', '/awb', { body: { courierId: pick }, ok: (d) => `AWB ${d.order.shipment.awb} assigned` })}>Assign AWB</Button>
                    <Button size="sm" icon="refresh" onClick={loadCouriers}>Rates</Button>
                  </div>
                </>
              )}
            </div>
          </li>

          {/* 3. Pickup */}
          <li className={step > 3 ? 'is-done' : step === 3 ? 'is-now' : ''}>
            <span className="a-ship__n">{step > 3 ? <Icon name="check" size={13} strokeWidth={2.4} /> : 3}</span>
            <div>
              <b>Schedule pickup</b>
              {s?.pickupScheduledAt ? <small>Courier pickup on {date(s.pickupScheduledAt)}</small> : step === 3 && manage && (
                <div className="a-card__btns">
                  <Button tone="primary" size="sm" icon="truck" loading={busy === 'pickup'} onClick={() => act('pickup', '/pickup', { ok: 'Pickup scheduled' })}>Request pickup</Button>
                </div>
              )}
            </div>
          </li>

          {/* 4. Documents + tracking */}
          <li className={step === 4 ? 'is-now' : ''}>
            <span className="a-ship__n">4</span>
            <div>
              <b>Label, manifest & tracking</b>
              {s?.awb && (
                <>
                  <div className="a-card__btns">
                    {manage && <Button size="sm" icon="printer" loading={busy === 'label'} onClick={() => openPdf('label')}>Label</Button>}
                    {manage && <Button size="sm" icon="download" loading={busy === 'manifest'} onClick={() => openPdf('manifest')}>Manifest</Button>}
                    <Button size="sm" icon="refresh" loading={busy === 'track'} onClick={() => act('track', '/track', { ok: 'Tracking updated' })}>Refresh tracking</Button>
                    {s.trackUrl && <a className="a-btn a-btn--ghost a-btn--sm" href={s.trackUrl} target="_blank" rel="noreferrer"><Icon name="link" size={16} /><span>Track page</span></a>}
                  </div>
                  {s.lastStatus && <p className="a-ship__status">Latest: <b>{s.lastStatus}</b></p>}
                  {s.events?.length > 0 && (
                    <ul className="a-events">
                      {s.events.slice(0, 8).map((e, i) => <li key={i}><b>{e.status}</b><small>{e.location} · {dateTime(e.at)}</small></li>)}
                    </ul>
                  )}
                </>
              )}
            </div>
          </li>
        </ol>
      )}

      {s && manage && !['delivered', 'shipped'].includes(order.status) && (
        <div className="a-card__btns a-card__btns--end">
          <Button size="sm" tone="danger-ghost" loading={busy === 'cancel'} onClick={cancel}>Cancel shipment</Button>
        </div>
      )}
      {order.shipment?.cancelledAt && !s && <p className="a-muted a-small">A previous shipment was cancelled on {date(order.shipment.cancelledAt)}.</p>}
    </Card>
  );
}

/* ---------- Timeline + internal notes ---------- */
function Timeline({ order, act, busy, can }) {
  const [text, setText] = useState('');
  const items = [
    ...order.history.map((h) => ({ at: h.at, kind: 'event', title: h.note || ORDER_STATUS[h.status]?.label, status: h.status })),
    ...(order.adminNotes ?? []).map((n) => ({ at: n.at, kind: 'note', title: n.text, by: n.by })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  const add = async (e) => {
    e.preventDefault();
    const d = await act('note', '/notes', { body: { text }, ok: 'Note added' });
    if (d) setText('');
  };
  return (
    <Card title="Timeline" sub="Order events and internal notes (customers never see notes)">
      {can('orders.update') && (
        <form className="a-noteform" onSubmit={add}>
          <input className="a-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add an internal note…" maxLength={1000} />
          <Button tone="primary" type="submit" loading={busy === 'note'} disabled={text.trim().length < 2}>Add</Button>
        </form>
      )}
      <ul className="a-timeline">
        {items.map((it, i) => (
          <li key={i} className={`a-timeline__${it.kind}`}>
            <span className="a-timeline__dot" />
            <div>
              <b>{it.title}</b>
              <small>{dateTime(it.at)}{it.by ? ` · ${it.by}` : ''}{it.kind === 'note' ? ' · internal note' : ''}</small>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ---------- Printable GST invoice (shown only when printing) ---------- */
function Invoice({ order, inv }) {
  const tax = taxBreakdown(order, inv);
  const taxable = Math.round((order.total - tax.gst) * 100) / 100;
  const shipLabel = order.shippingMethod === 'express' ? 'Express delivery' : 'Standard delivery';
  return (
    <section className="a-invoice" aria-hidden="true">
      <header>
        <div><h2>{inv?.storeName || 'Prakritik'}</h2><p>{inv?.address}</p>{inv?.gstin && <p>GSTIN: {inv.gstin}</p>}<p>{[inv?.email, inv?.phone].filter(Boolean).join(' · ')}</p></div>
        <div className="r"><h3>Tax Invoice</h3><p>Invoice no: INV-{order.orderNumber.replace('PRK-', '')}</p><p>Order: {order.orderNumber}</p><p>Date: {date(order.createdAt)}</p></div>
      </header>
      <div className="a-invoice__to">
        <p><b>Bill / ship to</b></p>
        <p>{order.contact.name}<br />{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city}, {order.address.state} – {order.address.pincode}<br />+91 {order.contact.phone} · {order.contact.email}</p>
      </div>
      <table>
        <thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate ({tax.modeLabel} {tax.taxLabel})</th><th>Amount</th></tr></thead>
        <tbody>
          {order.items.map((it, i) => <tr key={i}><td>{i + 1}</td><td>{it.name}</td><td>{it.qty}</td><td>{inr(it.price)}</td><td>{inr(it.price * it.qty)}</td></tr>)}
          {order.discount > 0 && <tr><td /><td>Discount{order.coupon?.code ? ` (${order.coupon.code})` : ''}</td><td /><td /><td>−{inr(order.discount)}</td></tr>}
          <tr><td /><td>{shipLabel}</td><td /><td /><td>{order.shipping ? inr(order.shipping) : 'Free'}</td></tr>
          {order.codFee > 0 && <tr><td /><td>COD handling fee</td><td /><td /><td>{inr(order.codFee)}</td></tr>}
        </tbody>
        <tfoot>
          <tr><td colSpan="4">Taxable value</td><td>{inr(taxable)}</td></tr>
          {tax.gst > 0 && (tax.sameState ? (
            <>
              <tr><td colSpan="4">CGST ({tax.mode})</td><td>{inr(tax.cgst)}</td></tr>
              <tr><td colSpan="4">SGST ({tax.mode})</td><td>{inr(tax.sgst)}</td></tr>
            </>
          ) : (
            <tr><td colSpan="4">IGST ({tax.mode})</td><td>{inr(tax.gst)}</td></tr>
          ))}
          <tr><td colSpan="4"><b>Total</b></td><td><b>{inr(order.total)}</b></td></tr>
        </tfoot>
      </table>
      <p className="a-invoice__foot">Payment: {order.payment.method === 'cod' ? 'Cash on Delivery' : 'Online (Razorpay)'} · {order.payment.status}. This is a computer-generated invoice.</p>
    </section>
  );
}
