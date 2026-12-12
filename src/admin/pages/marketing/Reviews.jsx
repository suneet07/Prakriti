// admin/pages/Reviews.jsx
// -----------------------------------------------------------------------------
// Product reviews written by customers. Hide (moderate) or delete.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, PageHead, Pagination, SearchInput, TableSkeleton, Tabs, useConfirm, useToast } from '../../components/ui.jsx';
import { ago } from '../../lib/format.js';

const Stars = ({ n }) => <span className="a-stars" aria-label={`${n} stars`}>{'★★★★★'.slice(0, n)}<i>{'★★★★★'.slice(n)}</i></span>;

export default function Reviews() {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [rating, setRating] = useState('');
  const [hidden, setHidden] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, loading, error, reload, setData } = useApi(`/reviews?q=${encodeURIComponent(dq)}&rating=${rating}&hidden=${hidden}&page=${page}`);

  const toggle = async (r) => {
    try {
      await adminApi(`/reviews/${r.id}`, { method: 'PATCH', body: { hidden: !r.hidden } });
      setData((old) => ({ ...old, items: old.items.map((x) => (x.id === r.id ? { ...x, hidden: !r.hidden } : x)) }));
      toast(r.hidden ? 'Review is visible again' : 'Review hidden from the store');
    } catch (e) { toast.error(e.message); }
  };
  const remove = async (r) => {
    if (!(await confirm({ title: 'Delete this review?', text: 'This cannot be undone. Hiding is usually enough.', confirmLabel: 'Delete' }))) return;
    try { await adminApi(`/reviews/${r.id}`, { method: 'DELETE' }); toast('Review deleted'); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHead title="Reviews" sub="What customers say about products. Hide anything off-topic or abusive." />
      <Card pad={false}>
        <div className="a-toolbar">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Words, name or product" />
          <select className="a-input a-input--sm" value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }} aria-label="Rating">
            <option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
          </select>
          <Tabs value={hidden} onChange={(v) => { setHidden(v); setPage(1); }} items={[{ value: '', label: 'All' }, { value: '0', label: 'Visible' }, { value: '1', label: 'Hidden' }]} />
        </div>
        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton /> : data?.items.length === 0 ? <Empty icon="reviews" title="No reviews yet" text="Signed-in customers can review products on the product page." /> : data && (
          <ul className="a-msgs">
            {data.items.map((r) => (
              <li key={r.id} className={r.hidden ? 'is-done' : ''}>
                <div className="a-msgs__head">
                  <Stars n={r.rating} /><b>{r.title}</b>
                  {r.verified && <Badge tone="ok" dot={false}>Verified buyer</Badge>}
                  {r.hidden && <Badge tone="muted" dot={false}>Hidden</Badge>}
                  <small>{ago(r.createdAt)}</small>
                </div>
                {r.body && <p>{r.body}</p>}
                <div className="a-msgs__foot">
                  <span className="a-muted a-small">{r.name} on <a className="a-link" href={`/product/${r.product}`} target="_blank" rel="noreferrer">{r.productName}</a></span>
                  <span className="a-grow" />
                  {can('reviews.moderate') && <Button size="sm" icon={r.hidden ? 'eye' : 'eyeOff'} onClick={() => toggle(r)}>{r.hidden ? 'Show' : 'Hide'}</Button>}
                  {can('reviews.delete') && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(r)} aria-label="Delete"><Icon name="trash" /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={setPage} />
      </Card>
    </>
  );
}
