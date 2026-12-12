// admin/pages/CustomerDetail.jsx
// -----------------------------------------------------------------------------
// One customer: contact, lifetime numbers, saved addresses, order history.
// -----------------------------------------------------------------------------
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../../hooks/useApi.js';
import Icon from '../../components/Icon.jsx';
import { Avatar, Card, Empty, ErrorNote, PayBadge, Skeleton, StatusBadge } from '../../components/ui.jsx';
import { inr, date, dateTime } from '../../lib/format.js';

export default function CustomerDetail() {
  const { id } = useParams();
  const { data, error, reload } = useApi(`/customers/${id}`);
  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (!data) return <Skeleton h={300} />;
  const c = data.customer;
  return (
    <>
      <div className="a-pagehead">
        <div>
          <Link to="/admin/customers" className="a-back"><Icon name="back" size={16} /> Customers</Link>
          <h1 className="a-flex"><Avatar name={c.name || c.email} src={c.picture} size={44} /> {c.name || c.email}</h1>
          <p>Customer since {date(c.createdAt)} · last sign-in {dateTime(c.lastLoginAt)}</p>
        </div>
      </div>
      <div className="a-kpis a-kpis--3">
        <div className="a-kpi"><span className="a-kpi__label">Orders</span><div className="a-kpi__value">{c.orders}</div></div>
        <div className="a-kpi"><span className="a-kpi__label">Total spent</span><div className="a-kpi__value">{inr(c.spent)}</div></div>
        <div className="a-kpi"><span className="a-kpi__label">Average order</span><div className="a-kpi__value">{inr(c.orders ? Math.round(c.spent / c.orders) : 0)}</div></div>
      </div>
      <div className="a-grid a-grid--detail">
        <Card title="Orders" pad={false}>
          {data.orders.length ? (
            <table className="a-table a-table--hover">
              <thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="a-strong" to={`/admin/orders/${o.id}`}>{o.orderNumber}</Link><small>{o.city}</small></td>
                    <td>{date(o.createdAt)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><PayBadge status={o.payment} /></td>
                    <td className="r a-strong">{inr(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty icon="orders" title="No orders yet" />}
        </Card>
        <div className="a-stack">
          <Card title="Contact">
            <div className="a-cust">
              <a href={`mailto:${c.email}`}><Icon name="mail" size={14} />{c.email}</a>
              {c.phone && <a href={`tel:+91${c.phone}`}><Icon name="phone" size={14} />+91 {c.phone}</a>}
              <span className="a-muted a-small">{c.google ? 'Signs in with Google' : 'Email + password account'}</span>
            </div>
          </Card>
          <Card title="Addresses used">
            {data.addresses.length ? data.addresses.map((a, i) => (
              <p key={i} className="a-addrline"><Icon name="pin" size={14} />{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} – {a.pincode}</p>
            )) : <p className="a-muted">No orders yet.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
