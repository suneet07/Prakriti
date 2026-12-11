// pages/Track/Track.jsx
// -----------------------------------------------------------------------------
// /track-order: look up an order with its number + the email or phone used at
// checkout. Orders placed from this browser are listed as quick links.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import OrderView from '../Order/OrderView.jsx';
import { recentOrders } from '../Order/recentOrders.js';
import { api } from '../../lib/api.js';
import '../Order/Order.css';

export default function Track() {
  const [params] = useSearchParams();
  const [number, setNumber] = useState(params.get('order') ?? '');
  const [contact, setContact] = useState('');
  const [state, setState] = useState({ busy: false, error: '', order: null });
  const recent = recentOrders();

  useEffect(() => { document.title = 'Track your order | Prakritik'; }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!number.trim() || !contact.trim()) {
      setState({ busy: false, error: 'Please enter your order number and the email or phone you used.', order: null });
      return;
    }
    setState({ busy: true, error: '', order: null });
    try {
      const d = await api('/orders/track', { method: 'POST', body: { orderNumber: number.trim(), contact: contact.trim() } });
      setState({ busy: false, error: '', order: d.order });
    } catch (err) {
      setState({ busy: false, error: err.message, order: null });
    }
  };

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Track order</li></ol>
          <h1 className="page-title">Track your <em>order</em></h1>
          <p className="page-lede">Enter the order number from your confirmation (it starts with PRK-) and the email or phone you used at checkout.</p>
        </header>

        <form className="track__form" onSubmit={submit} noValidate>
          <label className="field"><span>Order number</span><input className="input" placeholder="PRK-XXXXXX" value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} /></label>
          <label className="field"><span>Email or phone</span><input className="input" value={contact} onChange={(e) => setContact(e.target.value)} /></label>
          <button className="sbtn sbtn--solid" disabled={state.busy}>{state.busy ? 'Looking…' : 'Track'}</button>
        </form>

        {recent.length > 0 && (
          <p className="track__recent">
            Ordered from this device:{' '}
            {recent.map((o) => <Link key={o.number} to={`/order/${o.number}?k=${encodeURIComponent(o.key)}`}>{o.number}</Link>)}
          </p>
        )}

        {state.error && <p className="notice notice--err" role="alert">{state.error}</p>}
        {state.order && <div className="track__result"><OrderView order={state.order} /></div>}
      </main>
      <Footer />
    </>
  );
}
