// pages/Account/MyOrders.jsx
// -----------------------------------------------------------------------------
// /account/orders: the signed-in customer's orders (placed while signed in,
// or as a guest with the same email). Signed-out visitors are sent to /login.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { STATUS_TEXT } from '../Order/OrderView.jsx';
import { api } from '../../lib/api.js';
import { rupees } from '../../lib/pricing.js';
import '../Order/Order.css';

export default function MyOrders() {
  const { user, ready } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { document.title = 'My orders | Prakritik'; }, []);
  useEffect(() => {
    if (user) api('/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  }, [user]);

  if (ready && !user) return <Navigate to="/login" replace />;

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>My orders</li></ol>
          <h1 className="page-title">My <em>orders</em></h1>
        </header>
        {error && <p className="notice notice--err">{error}</p>}
        {!orders ? <p>Loading…</p> : orders.length === 0 ? (
          <div className="empty">
            <p>No orders yet. When you place one, it will show up here.</p>
            <Link className="sbtn sbtn--solid" to="/shop">Start shopping</Link>
          </div>
        ) : (
          <ul className="olist">
            {orders.map((o) => (
              <li key={o.orderNumber}>
                <Link to={`/order/${o.orderNumber}?k=${encodeURIComponent(o.key)}`}>
                  <span className="olist__num">{o.orderNumber}</span>
                  <span className="olist__meta">
                    {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {o.items.reduce((n, i) => n + i.qty, 0)} items
                  </span>
                  <span className="pill">{STATUS_TEXT[o.status]}</span>
                  <b>{rupees(o.total)}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </>
  );
}
