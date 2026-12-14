// pages/Order/OrderView.jsx
// -----------------------------------------------------------------------------
// Shows one order: status steps, items, totals, payment, delivery address.
// Used by the order confirmation page, Track order and My orders.
// `onPay` (optional) shows a "Pay now" button for unpaid online orders.
// -----------------------------------------------------------------------------
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { rupees } from '../../lib/pricing.js';
import './Order.css';
import { focus } from '../../lib/focus.js'; // keep photo subjects in view when cropped

const STEPS = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export const STATUS_TEXT = {
  awaiting_payment: 'Waiting for payment',
  placed: 'Order placed',
  confirmed: 'Confirmed',
  packed: 'Packed, ready to ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

const date = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function OrderView({ order, onPay, paying }) {
  // "packed" (set from the admin panel) shows as the Confirmed step.
  const stepIndex = STEPS.findIndex((s) => s.key === (order.status === 'packed' ? 'confirmed' : order.status));
  const unpaid = order.payment.method === 'razorpay' && ['pending', 'failed'].includes(order.payment.status);

  return (
    <div className="oview">
      <div className="oview__top">
        <div>
          <p className="oview__label">Order number</p>
          <p className="oview__number">{order.orderNumber}</p>
          <p className="oview__date">Placed {date(order.createdAt)}</p>
        </div>
        <span className={`pill${order.status === 'cancelled' ? ' pill--bad' : unpaid ? ' pill--warn' : ''}`}>{STATUS_TEXT[order.status]}</span>
      </div>

      {/* Progress: Placed > Confirmed > Shipped > Delivered */}
      {/* Courier tracking (AWB from Shiprocket, added in the admin panel) */}
      {order.tracking?.awb && (
        <p className="notice oview__track">
          Shipped with <b>{order.tracking.courier || 'our courier partner'}</b> · AWB <b>{order.tracking.awb}</b>
          {order.tracking.url && <> · <a href={order.tracking.url} target="_blank" rel="noreferrer">Track parcel</a></>}
        </p>
      )}

      {!['cancelled', 'returned', 'awaiting_payment'].includes(order.status) && (
        <ol className="osteps" aria-label="Order progress">
          {STEPS.map((s, i) => (
            <li key={s.key} className={i <= stepIndex ? 'is-done' : ''}>
              <motion.span className="osteps__dot" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15 * i }} />
              {s.label}
            </li>
          ))}
        </ol>
      )}

      {unpaid && (
        <div className="notice notice--err oview__pay">
          <p>This order is waiting for payment. It will be confirmed as soon as the payment goes through.</p>
          {onPay && <button type="button" className="sbtn sbtn--maroon" onClick={onPay} disabled={paying}>{paying ? 'Opening…' : `Pay ${rupees(order.total)} now`}</button>}
        </div>
      )}

      <div className="oview__grid">
        <section>
          <h2 className="h-sub">Items</h2>
          <ul className="osum">
            {order.items.map((it, i) => (
              <li key={i}>
                <span className="osum__img"><img src={it.img} alt="" style={focus(it.img)} /><i>{it.qty}</i></span>
                <span className="osum__name">
                  <Link to={`/product/${it.slug}`}>{it.name}</Link>
                  {it.personalization?.names && <small>Names: {it.personalization.names}</small>}
                  {it.personalization?.message && <small>Message: “{it.personalization.message}”</small>}
                </span>
                <b>{rupees(it.price * it.qty)}</b>
              </li>
            ))}
          </ul>
          <dl className="sumlist oview__totals">
            <div><dt>Subtotal</dt><dd>{rupees(order.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{order.shipping ? rupees(order.shipping) : 'Free'}</dd></div>
            <div className="sumlist__total"><dt>Total</dt><dd>{rupees(order.total)}</dd></div>
          </dl>
          <p className="checkout__tax">Includes {rupees(order.gst)} GST.</p>
        </section>

        <section className="oview__side">
          <div className="panel">
            <h3 className="h-sub">Payment</h3>
            <p>{order.payment.method === 'cod' ? 'Cash on Delivery' : 'Paid online (Razorpay)'}<br />
              <small>Status: {order.payment.status === 'paid' ? 'Paid' : order.payment.method === 'cod' ? 'Pay on delivery' : 'Not paid yet'}</small></p>
          </div>
          <div className="panel">
            <h3 className="h-sub">Delivering to</h3>
            <p>
              {order.contact.name}<br />
              {order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />
              {order.address.city}, {order.address.state} {order.address.pincode}<br />
              <small>{order.contact.phone} · {order.contact.email}</small>
            </p>
          </div>
          {order.history?.length > 0 && (
            <div className="panel">
              <h3 className="h-sub">Updates</h3>
              <ul className="ohist">
                {[...order.history].reverse().map((h, i) => <li key={i}><b>{h.note || STATUS_TEXT[h.status]}</b><small>{date(h.at)}</small></li>)}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
