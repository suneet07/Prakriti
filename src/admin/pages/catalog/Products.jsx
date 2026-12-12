// admin/pages/Products.jsx
// -----------------------------------------------------------------------------
// Product list with search, category / status / stock filters, sort, and
// INLINE edits (stock, price, live switch) saved by AJAX the moment you leave
// the field. Recycle Bin tab shows deleted products with Restore.
// -----------------------------------------------------------------------------
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi, useDebounced } from '../../hooks/useApi.js';
import { adminApi, downloadCsv } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, Modal, PageHead, Pagination, SearchInput, TableSkeleton, Tabs, Toggle, useConfirm, useToast } from '../../components/ui.jsx';
import { inr, ago } from '../../lib/format.js';

const STATUS_TONE = { active: 'ok', draft: 'warn', inactive: 'muted' };

/* Number cell that saves on blur / Enter (only when changed). */
function InlineNumber({ value, onSave, prefix, disabled, warn }) {
  const [v, setV] = useState(String(value));
  const [saving, setSaving] = useState(false);
  const commit = async () => {
    if (String(value) === v || v === '') { setV(String(value)); return; }
    setSaving(true);
    const ok = await onSave(Number(v));
    setSaving(false);
    if (!ok) setV(String(value));
  };
  return (
    <span className={`a-inline${saving ? ' is-saving' : ''}${warn ? ' is-warn' : ''}`}>
      {prefix && <i>{prefix}</i>}
      <input type="number" min="0" value={v} disabled={disabled} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onClick={(e) => e.stopPropagation()} aria-label="Edit value" />
    </span>
  );
}

export default function Products() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { can } = useAdminAuth();
  const [q, setQ] = useState(params.get('q') || '');
  const dq = useDebounced(q);
  const trash = params.get('trash') === '1';
  const type = params.get('type') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const stock = params.get('stock') || '';
  const sort = params.get('sort') || 'new';
  const page = Number(params.get('page')) || 1;
  const importRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState(null);

  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const qs = new URLSearchParams({ q: dq, category, status, stock, type, sort, page: String(page), ...(trash ? { trash: '1' } : {}) });
  [...qs.keys()].forEach((k) => !qs.get(k) && qs.delete(k));
  const { data, loading, error, reload, setData } = useApi(`/products?${qs}`);
  const { data: cats } = useApi('/categories');
  const canEdit = can('products.update');

  const doImport = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setImporting(true);
    try {
      const r = await adminApi('/products/import', { method: 'POST', body: fd });
      setImportReport(r);
      toast(`Imported: ${r.created} created, ${r.updated} updated`);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = '';
    }
  };

  /* Inline save: patch one field, put the fresh row in the table. */
  const quick = async (p, patch, msg) => {
    try {
      const d = await adminApi(`/products/${p.id}/quick`, { method: 'PATCH', body: patch });
      setData((old) => ({ ...old, items: old.items.map((x) => (x.id === p.id ? d.product : x)) }));
      toast(msg || 'Saved');
      return true;
    } catch (e) {
      toast.error(e.details ? Object.values(e.details)[0] : e.message);
      return false;
    }
  };

  const remove = async (p) => {
    if (!(await confirm({ title: `Delete “${p.name}”?`, text: 'It disappears from the store and moves to the Recycle Bin. You can restore it later.', confirmLabel: 'Move to bin' }))) return;
    try { await adminApi(`/products/${p.id}`, { method: 'DELETE' }); toast('Moved to Recycle Bin'); reload(); } catch (e) { toast.error(e.message); }
  };
  const restore = async (p) => {
    try { await adminApi(`/products/${p.id}/restore`, { method: 'POST' }); toast(`Restored “${p.name}”`); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHead
        title={type === 'quotation' ? 'RFQ products' : 'Products'}
        sub={type === 'quotation' ? 'Quotation-only products where customers request a bulk or custom quote instead of checking out.' : 'Edit stock and price right in the table, or open a product for the full editor.'}
        actions={<>
          <Button icon="download" onClick={() => downloadCsv('/products/export.xlsx', 'prakritik-products.xlsx').catch((e) => toast.error(e.message))}>Export Excel</Button>
          <Button onClick={() => downloadCsv('/products/template.xlsx', 'prakritik-products-template.xlsx').catch((e) => toast.error(e.message))}>Template</Button>
          {can('products.create') && (
            <>
              <Button icon="upload" loading={importing} onClick={() => importRef.current?.click()}>Import Excel</Button>
              <input ref={importRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => doImport(e.target.files?.[0])} />
              <Link className="a-btn a-btn--primary" to={type === 'quotation' ? '/admin/products/new?type=quotation' : '/admin/products/new'}><Icon name="plus" size={16} /><span>Add product</span></Link>
            </>
          )}
        </>}
      />

      <Tabs value={trash ? 'trash' : stock || 'all'} onChange={(v) => set({ trash: v === 'trash' ? '1' : '', stock: ['low', 'out'].includes(v) ? v : '' })}
        items={[{ value: 'all', label: 'All products' }, { value: 'low', label: 'Low stock' }, { value: 'out', label: 'Out of stock' }, { value: 'trash', label: 'Recycle bin' }]} />

      <Card pad={false}>
        <div className="a-toolbar">
          <SearchInput value={q} onChange={(v) => { setQ(v); set({ q: v }); }} placeholder="Name, SKU or tag" />
          <select className="a-input a-input--sm" value={category} onChange={(e) => set({ category: e.target.value })} aria-label="Category">
            <option value="">All categories</option>
            {cats?.items.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <select className="a-input a-input--sm" value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
            <option value="">Any status</option><option value="active">Live</option><option value="draft">Draft</option><option value="inactive">Hidden</option>
          </select>
          <select className="a-input a-input--sm" value={sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
            <option value="new">Newest</option><option value="updated">Recently edited</option><option value="name">Name A–Z</option><option value="price">Price low–high</option><option value="-price">Price high–low</option><option value="stock">Stock low–high</option>
          </select>
        </div>

        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={6} /> : data?.items.length === 0 ? (
          <Empty icon={trash ? 'trash' : 'products'} title={trash ? 'Recycle bin is empty' : 'No products found'} text={trash ? 'Deleted products land here.' : 'Try another search or filter.'} />
        ) : data && (
          <div className={`a-tablewrap${loading ? ' is-loading' : ''}`}>
            <table className="a-table a-table--hover">
              <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Live</th><th className="r">Actions</th></tr></thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} onClick={() => !trash && navigate(`/admin/products/${p.id}`)}>
                    <td>
                      <span className="a-cellimg">
                        {p.img ? <img src={p.img} alt="" /> : <span className="a-thumb"><Icon name="image" size={16} /></span>}
                        <span><b>{p.name}</b><small>{p.sku || p.slug} · edited {ago(p.updatedAt)}{p.featured ? ' · ★ featured' : ''}</small></span>
                      </span>
                    </td>
                    <td>{p.categoryName}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {canEdit && !trash ? <InlineNumber value={p.price} prefix="₹" onSave={(v) => quick(p, { price: v }, `Price saved: ${inr(v)}`)} /> : inr(p.price)}
                      {p.originalPrice > p.price && <small className="a-strike">{inr(p.originalPrice)}</small>}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {canEdit && !trash ? <InlineNumber value={p.stock} warn={p.stock <= p.lowStockAt} onSave={(v) => quick(p, { stock: v }, `Stock saved: ${v}`)} /> : p.stock}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {canEdit && !trash && p.status !== 'draft'
                        ? <Toggle checked={p.status === 'active'} onChange={(on) => quick(p, { status: on ? 'active' : 'inactive' }, on ? 'Product is live' : 'Product hidden')} />
                        : <Badge tone={STATUS_TONE[p.status]}>{p.status === 'active' ? 'Live' : p.status === 'draft' ? 'Draft' : 'Hidden'}</Badge>}
                    </td>
                    <td className="r" onClick={(e) => e.stopPropagation()}>
                      <span className="a-rowactions">
                        {trash ? (can('products.delete') && <Button size="sm" tone="soft" icon="refresh" onClick={() => restore(p)}>Restore</Button>) : (
                          <>
                            <a className="a-iconbtn" href={`/product/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View on store" title="View on store"><Icon name="eye" /></a>
                            {can('products.delete') && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(p)} aria-label="Delete" title="Move to Recycle Bin"><Icon name="trash" /></button>}
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={data?.page} pages={data?.pages} total={data?.total} onPage={(p) => set({ page: String(p) })} />
      </Card>

      <Modal open={!!importReport} onClose={() => setImportReport(null)} title="Excel import summary"
        footer={<Button tone="primary" onClick={() => setImportReport(null)}>Done</Button>}>
        {importReport && (
          <div className="a-stack">
            <div className="a-kpis a-kpis--3">
              <div className="a-kpi"><span className="a-kpi__label">Created</span><div className="a-kpi__value">{importReport.created || 0}</div></div>
              <div className="a-kpi"><span className="a-kpi__label">Updated</span><div className="a-kpi__value">{importReport.updated || 0}</div></div>
              <div className="a-kpi"><span className="a-kpi__label">Skipped</span><div className="a-kpi__value">{importReport.skipped?.length || 0}</div></div>
            </div>
            {importReport.skipped?.length > 0 && (
              <div>
                <p className="a-eyebrow">Skipped rows</p>
                <ul className="a-notes">
                  {importReport.skipped.slice(0, 20).map((s, i) => (
                    <li key={i}><b>Row {s.row}</b>{s.name ? ` · ${s.name}` : ''}<small>{s.reason}</small></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
