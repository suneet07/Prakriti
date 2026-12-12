// admin/pages/Enquiries.jsx
// -----------------------------------------------------------------------------
// Inbox for the two public forms:
//   Corporate quotes  (/corporate-orders)  status: new > contacted > quoted > won / lost
//   Contact messages  (/contact)           open / handled
// Status changes save instantly (AJAX) and the row updates in place.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, PageHead, Pagination, SearchInput, TableSkeleton, Tabs, useConfirm, useToast } from '../../components/ui.jsx';
import { ago, date, dateTime } from '../../lib/format.js';

const QUOTE = { new: ['New', 'info'], contacted: ['Contacted', 'violet'], quoted: ['Quoted', 'warn'], won: ['Won', 'ok'], lost: ['Lost', 'muted'] };

export default function Enquiries() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'quotes';
  return (
    <>
      <PageHead title="Enquiries" sub="Corporate quote requests and contact messages from the store." />
      <Tabs value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={[{ value: 'quotes', label: 'Corporate quotes' }, { value: 'messages', label: 'Contact messages' }]} />
      {tab === 'quotes' ? <Quotes /> : <Messages />}
    </>
  );
}

function Quotes() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const dq = useDebounced(q);
  const { data, loading, error, reload, setData } = useApi(`/enquiries/quotes?status=${status}&q=${encodeURIComponent(dq)}&page=${page}`);

  const change = async (row, s) => {
    try {
      const d = await adminApi(`/enquiries/quotes/${row.id}`, { method: 'PATCH', body: { status: s } });
      setData((old) => ({ ...old, items: old.items.map((x) => (x.id === row.id ? d.quote : x)) }));
      toast(`Marked ${QUOTE[s][0].toLowerCase()}`);
    } catch (e) { toast.error(e.message); }
  };
  const remove = async (row) => {
    if (!(await confirm({ title: 'Delete this enquiry?', text: `${row.company} (${row.reference}). This cannot be undone.`, confirmLabel: 'Delete' }))) return;
    try { await adminApi(`/enquiries/quotes/${row.id}`, { method: 'DELETE' }); toast('Deleted'); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <Card pad={false}>
      <div className="a-toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Company, name, email, reference" />
        <select className="a-input a-input--sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status">
          <option value="">All statuses</option>
          {Object.entries(QUOTE).map(([k, [l]]) => <option key={k} value={k}>{l} {data?.counts?.[k] ? `(${data.counts[k]})` : ''}</option>)}
        </select>
      </div>
      {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
      {!data && loading ? <TableSkeleton /> : data?.items.length === 0 ? <Empty icon="enquiries" title="No quote requests" text="Requests from the Corporate orders page land here." /> : data && (
        <table className="a-table">
          <thead><tr><th>Company</th><th>Need</th><th>Contact</th><th>Status</th><th className="r" /></tr></thead>
          <tbody>
            {data.items.map((r) => (
              <tr key={r.id}>
                <td><b>{r.company}</b><small>{r.reference} · {ago(r.createdAt)}</small></td>
                <td>{r.quantity} units{r.budget ? ` · ${r.budget}` : ''}<small>{r.purpose || '—'}{r.neededBy ? ` · by ${date(r.neededBy)}` : ''}</small></td>
                <td>{r.name}<small><a href={`mailto:${r.email}`}>{r.email}</a> · {r.phone}</small></td>
                <td>
                  {can('enquiries.update') ? (
                    <select className={`a-input a-input--sm a-select-tone a-select-tone--${QUOTE[r.status][1]}`} value={r.status} onChange={(e) => change(r, e.target.value)} aria-label="Quote status">
                      {Object.entries(QUOTE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  ) : <Badge tone={QUOTE[r.status][1]}>{QUOTE[r.status][0]}</Badge>}
                </td>
                <td className="r">
                  <span className="a-rowactions">
                    <button type="button" className="a-iconbtn" onClick={() => setOpen(open === r.id ? null : r.id)} aria-label="Show message"><Icon name="eye" /></button>
                    {can('enquiries.delete') && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(r)} aria-label="Delete"><Icon name="trash" /></button>}
                  </span>
                </td>
              </tr>
            )).flatMap((tr, i) => {
              const r = data.items[i];
              return open === r.id ? [tr, <tr key={`${r.id}-m`} className="a-table__expand"><td colSpan="5"><p>{r.message || 'No message.'}</p><small>City: {r.city || '—'} · Received {dateTime(r.createdAt)}</small></td></tr>] : [tr];
            })}
          </tbody>
        </table>
      )}
      <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
    </Card>
  );
}

function Messages() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [handled, setHandled] = useState('0');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi(`/enquiries/messages?handled=${handled}&q=${encodeURIComponent(dq)}&page=${page}`);

  const mark = async (m, h) => {
    try { await adminApi(`/enquiries/messages/${m.id}`, { method: 'PATCH', body: { handled: h } }); toast(h ? 'Marked handled' : 'Reopened'); reload(); } catch (e) { toast.error(e.message); }
  };
  const remove = async (m) => {
    if (!(await confirm({ title: 'Delete this message?', text: `From ${m.name}. This cannot be undone.`, confirmLabel: 'Delete' }))) return;
    try { await adminApi(`/enquiries/messages/${m.id}`, { method: 'DELETE' }); toast('Deleted'); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <Card pad={false}>
      <div className="a-toolbar">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Name, email, order no. or text" />
        <Tabs value={handled} onChange={(v) => { setHandled(v); setPage(1); }} items={[{ value: '0', label: 'Open', count: data?.open }, { value: '1', label: 'Handled' }, { value: '', label: 'All' }]} />
      </div>
      {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
      {!data && loading ? <TableSkeleton /> : data?.items.length === 0 ? <Empty icon="mail" title={handled === '0' ? 'Inbox zero' : 'No messages'} text="Messages from the Contact page land here." /> : data && (
        <ul className="a-msgs">
          {data.items.map((m) => (
            <li key={m.id} className={m.handled ? 'is-done' : ''}>
              <div className="a-msgs__head">
                <b>{m.name}</b>
                {m.topic && <Badge tone="info" dot={false}>{m.topic}</Badge>}
                {m.orderNumber && <Badge tone="violet" dot={false}>{m.orderNumber}</Badge>}
                <small>{ago(m.createdAt)}</small>
              </div>
              <p>{m.message}</p>
              <div className="a-msgs__foot">
                <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to Prakritik')}`} className="a-link"><Icon name="mail" size={14} /> {m.email}</a>
                {m.phone && <a href={`tel:${m.phone}`} className="a-link"><Icon name="phone" size={14} /> {m.phone}</a>}
                <span className="a-grow" />
                {can('enquiries.update') && <Button size="sm" tone={m.handled ? 'ghost' : 'soft'} icon={m.handled ? 'refresh' : 'check'} onClick={() => mark(m, !m.handled)}>{m.handled ? 'Reopen' : 'Mark handled'}</Button>}
                {can('enquiries.delete') && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(m)} aria-label="Delete"><Icon name="trash" /></button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
    </Card>
  );
}
