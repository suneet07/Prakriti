// admin/pages/Quotations.jsx
// -----------------------------------------------------------------------------
// Orders & Sales > RFQ Quotations. Requests sent from the "Request a quote"
// form on products of type "Quotation" (bulk / custom items without a fixed
// price). Staff move each request pending > contacted > quoted > closed,
// note the offered price and keep internal notes.
//   GET  /api/admin/quotations?status=&q=     PATCH /:id { status, quotedPrice }
//   POST /api/admin/quotations/:id/notes      DELETE /:id (recycle bin)
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Button, Card, Empty, ErrorNote, Field, Modal, PageHead, Pagination, SearchInput, Tabs, TableSkeleton, useConfirm, useToast } from '../../components/ui.jsx';
import { StateBadge } from '../../components/ResourcePage.jsx';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { ago, dateTime, inr } from '../../lib/format.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';

const STATES = [['pending', 'Pending'], ['contacted', 'Contacted'], ['quoted', 'Quoted'], ['closed', 'Closed']];

function Detail({ item, onClose, onChange }) {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState(item);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => setQ(item), [item]);
  if (!q) return null;
  const may = can('quotations.update');

  const patch = async (body) => {
    setBusy('save');
    try { const r = await adminApi(`/quotations/${q.id}`, { method: 'PATCH', body }); setQ(r.item); onChange(); toast('Saved'); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const addNote = async () => {
    setBusy('note');
    try { const r = await adminApi(`/quotations/${q.id}/notes`, { method: 'POST', body: { text: note } }); setQ(r.item); setNote(''); onChange(); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const remove = async () => {
    if (!(await confirm({ title: `Move ${q.number} to the recycle bin?`, confirmLabel: 'Move to bin' }))) return;
    try { await adminApi(`/quotations/${q.id}`, { method: 'DELETE' }); toast('Moved to the recycle bin'); onChange(); onClose(); } catch (e) { toast.error(e.message); }
  };
  const wa = q.phone ? `https://wa.me/${q.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}?text=${encodeURIComponent(`Hello ${q.name}, this is Prakritik about your quote request ${q.number} for ${q.product?.name}.`)}` : '';

  return (
    <Modal open onClose={onClose} title={`${q.number} · ${q.product?.name || 'Product'}`} wide
      footer={<>{can('quotations.delete') && <Button tone="danger-ghost" icon="trash" onClick={remove}>Move to bin</Button>}<span className="a-grow" /><Button onClick={onClose}>Close</Button></>}>
      <div className="a-grid a-grid--2">
        <div className="a-stack">
          <div>
            <p className="a-eyebrow">Customer</p>
            <div className="a-cust">
              <b>{q.name}</b>{q.company && <span>{q.company}</span>}
              <a href={`mailto:${q.email}`}><Icon name="mail" size={15} />{q.email}</a>
              {q.phone && <a href={`tel:${q.phone}`}><Icon name="phone" size={15} />{q.phone}</a>}
              {q.location && <span className="a-addrline"><Icon name="pin" size={15} />{q.location}</span>}
            </div>
            <div className="a-row a-mt">
              <a className="a-btn a-btn--ghost a-btn--sm" href={`mailto:${q.email}?subject=${encodeURIComponent(`Your quote ${q.number}`)}`}><Icon name="mail" size={15} /><span>Email</span></a>
              {wa && <a className="a-btn a-btn--ghost a-btn--sm" href={wa} target="_blank" rel="noreferrer"><Icon name="phone" size={15} /><span>WhatsApp</span></a>}
            </div>
          </div>
          <div>
            <p className="a-eyebrow">Request</p>
            <dl className="a-kv">
              <div><dt>Product</dt><dd>{q.product?.name}</dd></div>
              <div><dt>Quantity</dt><dd>{q.quantity}</dd></div>
              <div><dt>Received</dt><dd>{dateTime(q.createdAt)}</dd></div>
            </dl>
            {q.message && <p className="a-quote a-mt">{q.message}</p>}
          </div>
        </div>
        <div className="a-stack">
          <div className="a-form">
            <Field label="Status">
              <select className="a-input" value={q.status} disabled={!may || !!busy} onChange={(e) => patch({ status: e.target.value })}>
                {STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Quoted price per unit (₹)" hint={q.quotedPrice ? `Total for ${q.quantity}: ${inr(q.quotedPrice * q.quantity)}` : 'Optional, for your records.'}>
              <input className="a-input" type="number" min="0" defaultValue={q.quotedPrice || ''} disabled={!may} onBlur={(e) => Number(e.target.value) !== q.quotedPrice && patch({ quotedPrice: Number(e.target.value) || 0 })} />
            </Field>
          </div>
          <div>
            <p className="a-eyebrow">Internal notes</p>
            <ul className="a-notes">
              {(q.notes || []).map((n, i) => <li key={i}><p>{n.text}</p><small>{n.by} · {ago(n.at)}</small></li>)}
              {!q.notes?.length && <li className="a-muted a-small">No notes yet.</li>}
            </ul>
            {may && (
              <div className="a-row a-mt">
                <input className="a-input a-grow" value={note} placeholder="Called, sending catalogue…" onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && note.trim() && addNote()} />
                <Button size="sm" loading={busy === 'note'} disabled={!note.trim()} onClick={addNote}>Add</Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function Quotations() {
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const dq = useDebounced(q, 250);
  useEffect(() => setPage(1), [tab, dq]);
  const { data, loading, error, reload } = useApi(`/quotations?page=${page}&limit=25${tab ? `&status=${tab}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`);
  const items = data?.items ?? [];

  return (
    <>
      <PageHead title="RFQ quotations" sub="Quote requests for bulk and made-to-order products. Reply within a day, then mark them quoted." />
      <Card pad={false}>
        <div className="a-toolbar">
          <Tabs value={tab} onChange={setTab} items={[{ value: '', label: 'All' }, ...STATES.map(([value, label]) => ({ value, label }))]} />
          <SearchInput value={q} onChange={setQ} placeholder="Number, name, company, product…" />
        </div>
        {error ? <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>
          : !data && loading ? <TableSkeleton />
          : !items.length ? <Empty icon="quote" title={tab || dq ? 'Nothing matches' : 'No quote requests yet'} text="They arrive from the “Request a quote” form on quotation products." />
          : (
            <div className={`a-tablewrap${loading ? ' is-loading' : ''}`}>
              <table className="a-table a-table--hover">
                <thead><tr><th>Request</th><th>Customer</th><th>Product</th><th className="r">Qty</th><th>Received</th><th>Status</th></tr></thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id} onClick={() => setOpen(it)}>
                      <td><b className="a-mono">{it.number}</b></td>
                      <td><b>{it.name}</b><small>{it.company || it.email}</small></td>
                      <td>{it.product?.name}</td>
                      <td className="r">{it.quantity}</td>
                      <td>{ago(it.createdAt)}</td>
                      <td><StateBadge value={it.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
      {open && <Detail item={open} onClose={() => setOpen(null)} onChange={reload} />}
    </>
  );
}
