// admin/pages/Activity.jsx
// -----------------------------------------------------------------------------
// Activity log: who did what, when (sign-ins, status changes, refunds,
// product edits, role changes...). Read-only.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import Icon from '../../components/Icon.jsx';
import { Avatar, Card, Empty, ErrorNote, PageHead, Pagination, SearchInput, TableSkeleton } from '../../components/ui.jsx';
import { ago, dateTime } from '../../lib/format.js';

const AREAS = [['', 'Everything'], ['order', 'Orders'], ['payment', 'Payments'], ['shipping', 'Shipping'], ['product', 'Products'], ['category', 'Categories'], ['staff', 'Staff'], ['role', 'Roles'], ['settings', 'Settings'], ['auth', 'Sign-ins']];
const ICON = { order: 'orders', payment: 'rupee', shipping: 'truck', product: 'products', category: 'categories', staff: 'staff', role: 'roles', settings: 'settings', auth: 'lock', quote: 'enquiries', message: 'mail', review: 'reviews', orders: 'download' };

export default function Activity() {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi(`/activity?q=${encodeURIComponent(dq)}&action=${action}&page=${page}`);
  return (
    <>
      <PageHead title="Activity log" sub="Every change made in this panel, newest first." />
      <Card pad={false}>
        <div className="a-toolbar">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Order no., product, person…" />
          <select className="a-input a-input--sm" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Area">
            {AREAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={3} /> : data?.items.length === 0 ? <Empty icon="activity" title="Nothing yet" /> : data && (
          <ul className="a-feed">
            {data.items.map((a) => (
              <li key={a.id}>
                <span className="a-feed__icon"><Icon name={ICON[a.action.split('.')[0]] || 'activity'} size={16} /></span>
                <div>
                  <p><b>{a.staffName || 'System'}</b> {a.detail}</p>
                  <small title={dateTime(a.createdAt)}>{ago(a.createdAt)}{a.target ? ` · ${a.target}` : ''}</small>
                </div>
                <Avatar name={a.staffName || 'S'} size={28} />
              </li>
            ))}
          </ul>
        )}
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </Card>
    </>
  );
}
