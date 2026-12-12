// admin/pages/Customers.jsx
// -----------------------------------------------------------------------------
// Customer accounts with order count and lifetime spend. Search + CSV export.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { downloadCsv } from '../../lib/adminApi.js';
import { Avatar, Badge, Button, Card, Empty, ErrorNote, PageHead, Pagination, SearchInput, TableSkeleton, useToast } from '../../components/ui.jsx';
import { inr, date, ago } from '../../lib/format.js';

export default function Customers() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState(params.get('q') || '');
  const dq = useDebounced(q);
  const page = Number(params.get('page')) || 1;
  const { data, loading, error, reload } = useApi(`/customers?q=${encodeURIComponent(dq)}&page=${page}`);
  const setPage = (p) => { const n = new URLSearchParams(params); n.set('page', p); setParams(n, { replace: true }); };

  return (
    <>
      <PageHead title="Customers" sub="Registered shoppers. Guest checkouts are matched to accounts by email."
        actions={<Button icon="download" onClick={() => downloadCsv('/customers/export.csv', 'prakritik-customers.csv').catch((e) => toast.error(e.message))}>Export</Button>} />
      <Card pad={false}>
        <div className="a-toolbar"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Name, email or phone" /></div>
        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={5} /> : data?.items.length === 0 ? <Empty icon="customers" title="No customers yet" text="People who create an account on the store show up here." /> : data && (
          <div className={`a-tablewrap${loading ? ' is-loading' : ''}`}>
            <table className="a-table a-table--hover">
              <thead><tr><th>Customer</th><th>Phone</th><th>Joined</th><th>Orders</th><th className="r">Spent</th></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/admin/customers/${c.id}`)}>
                    <td><span className="a-cellimg"><Avatar name={c.name || c.email} src={c.picture} /><span><b>{c.name || '—'}</b><small>{c.email}</small></span></span></td>
                    <td>{c.phone || '—'}{c.google && <small><Badge tone="info" dot={false}>Google</Badge></small>}</td>
                    <td>{date(c.createdAt)}<small>last seen {ago(c.lastLoginAt)}</small></td>
                    <td>{c.orders}{c.lastOrderAt && <small>last {ago(c.lastOrderAt)}</small>}</td>
                    <td className="r a-strong">{inr(c.spent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </Card>
    </>
  );
}
