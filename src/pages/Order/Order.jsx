// pages/Order/Order.jsx
// -----------------------------------------------------------------------------
// /order/:number?k=KEY: the confirmation page after checkout (and the link a
// guest can bookmark). The key is the order's secret; without it the page
// asks the customer to use Track order instead.
// -----------------------------------------------------------------------------
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import OrderView from './OrderView.jsx';
import { api } from '../../lib/api.js';
import { payWithRazorpay } from '../../lib/razorpayCheckout.js';

export default function Order() {
  const { number } = useParams();
  const [params] = useSearchParams();
  const key = params.get('k') ?? '';
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => { document.title = `Order ${number} | Prakritik`; }, [number]);

  const load = useCallback(() => {
    api(`/orders/${encodeURIComponent(number)}?k=${encodeURIComponent(key)}`)
      .then((d) => setOrder(d.order))
      .catch((e) => setError(e.status === 404 ? 'not-found' : e.message));
  }, [number, key]);
  useEffect(load, [load]);

  // Retry an online payment for an unpaid order.
  const pay = async () => {
    setPaying(true);
    try {
      const { razorpay } = await api(`/orders/${number}/pay`, { method: 'POST', body: { k: key } });
      const result = await payWithRazorpay(razorpay);
      const d = await api(`/orders/${number}/verify`, { method: 'POST', body: { ...result, k: key } });
      setOrder(d.order);
    } catch (e) {
      if (!e.dismissed) setError(e.message);
    } finally {
      setPaying(false);
    }
  };

  const justPlaced = order && Date.now() - new Date(order.createdAt).getTime() < 10 * 60_000;

  return (
    <>
      <main className="page container">
        {error === 'not-found' ? (
          <div className="empty">
            <h1 className="page-title">Order not found</h1>
            <p>This link may be incomplete. You can look your order up with its number and your email or phone.</p>
            <Link className="sbtn sbtn--solid" to="/track-order">Track an order</Link>
          </div>
        ) : !order ? (
          <p>{error || 'Loading your order…'}</p>
        ) : (
          <>
            {justPlaced && (
              <motion.header className="ohero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <motion.span className="ohero__tick" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>✓</motion.span>
                <h1 className="page-title">Thank you, {order.contact.name.split(' ')[0]}!</h1>
                <p className="page-lede">
                  {order.status === 'awaiting_payment'
                    ? 'Your order is saved. Complete the payment below to confirm it.'
                    : `Your order is placed. We’ll send updates to ${order.contact.email}. Keep your order number handy to track it.`}
                </p>
              </motion.header>
            )}
            {error && <p className="notice notice--err">{error}</p>}
            <OrderView order={order} onPay={pay} paying={paying} />
            <p style={{ marginTop: 32 }}><Link className="sbtn sbtn--line" to="/shop">Continue shopping</Link></p>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
