// admin/components/ResourcePage.jsx
// -----------------------------------------------------------------------------
// One list + editor screen used by every simple content section (coupons,
// attributes, banners, menus, partners, team, blog categories ...). The
// section only describes itself; this component does the AJAX:
//
//   <ResourcePage
//     title="Coupons" endpoint="/coupons" noun="coupon" manage="coupons.manage"
//     columns={[{ label: 'Code', render: (c) => c.code }]}
//     fields={[{ key: 'code', label: 'Code', required: true }]}
//     defaults={{ type: 'percent', value: 10 }}
//   />
//
// Lists come from GET endpoint?q=&status=&page=, saving is POST / PATCH /:id,
// deleting moves the item to the Recycle Bin (DELETE /:id), and "reorder"
// sections get up / down arrows that save the order (POST /reorder).
// Sections with a full-page editor (blog posts, CMS pages) pass `editPath`.
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, Modal, PageHead, Pagination, SearchInput, Tabs, TableSkeleton, useConfirm, useToast } from './ui.jsx';
import { FormGrid } from './form.jsx';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { adminApi } from '../lib/adminApi.js';
import { useAdminAuth } from '../context/AdminAuth.jsx';

/* Common status badge for active / inactive / draft / published ... */
const TONES = { active: 'ok', published: 'ok', inactive: 'muted', draft: 'warn', archived: 'muted', pending: 'warn', contacted: 'info', quoted: 'violet', closed: 'muted' };
export const StateBadge = ({ value }) => <Badge tone={TONES[value] || 'muted'}>{String(value || '').replace(/^\w/, (c) => c.toUpperCase())}</Badge>;

export default function ResourcePage({
  title, sub, endpoint, noun = 'item', manage, columns, fields, defaults = {},
  tabs, tabKey = 'status', query = '', reorder = false, editPath, toForm = (x) => x, toBody = (x) => x,
  icon = 'layers', emptyText, wide = false, headActions, rowActions, search = true, canCreate = true, onSaved,
}) {
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const mayManage = !manage || can(manage);

  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q, 250);
  useEffect(() => setPage(1), [dq, tab, query]);

  const qs = new URLSearchParams({ page, limit: reorder ? 200 : 25, ...(dq ? { q: dq } : {}), ...(tab ? { [tabKey]: tab } : {}) }).toString();
  const { data, loading, error, reload, setData } = useApi(`${endpoint}?${qs}${query ? `&${query}` : ''}`);

  const [edit, setEdit] = useState(null); // { id?, form }
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const open = (item) => {
    if (editPath) return navigate(editPath(item));
    setErrors({});
    setEdit(item ? { id: item.id, form: toForm(structuredClone(item)) } : { form: structuredClone(defaults) });
    return null;
  };

  const save = async (e) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const body = toBody(edit.form);
      const r = edit.id ? await adminApi(`${endpoint}/${edit.id}`, { method: 'PATCH', body }) : await adminApi(endpoint, { method: 'POST', body });
      toast(edit.id ? `Saved ${noun}` : `Added ${noun}`);
      setEdit(null);
      onSaved?.(r.item);
      reload();
    } catch (ex) {
      setErrors(ex.details || {});
      toast.error(ex.message);
    } finally { setBusy(false); }
  };

  const remove = async (item) => {
    const ok = await confirm({ title: `Move this ${noun} to the recycle bin?`, text: 'You can restore it from Recycle bin later.', confirmLabel: 'Move to bin' });
    if (!ok) return;
    try {
      await adminApi(`${endpoint}/${item.id}`, { method: 'DELETE' });
      toast(`Moved to the recycle bin`);
      reload();
    } catch (ex) { toast.error(ex.message); }
  };

  // Up / down arrows for sections with an order (banners, menus ...).
  const move = async (i, d) => {
    const items = [...data.items];
    const [x] = items.splice(i, 1);
    items.splice(i + d, 0, x);
    setData({ ...data, items });
    try { await adminApi(`${endpoint}/reorder`, { method: 'POST', body: { ids: items.map((it) => it.id) } }); } catch (ex) { toast.error(ex.message); reload(); }
  };

  const items = data?.items ?? [];
  const cols = useMemo(() => columns, [columns]);

  return (
    <>
      <PageHead
        title={title}
        sub={sub}
        actions={<>{headActions}{canCreate && mayManage && <Button tone="primary" icon="plus" onClick={() => open(null)}>Add {noun}</Button>}</>}
      />
      <Card pad={false}>
        {(tabs || search) && (
          <div className="a-toolbar">
            {tabs && <Tabs value={tab} onChange={setTab} items={[{ value: '', label: 'All' }, ...tabs]} />}
            {search && <SearchInput value={q} onChange={setQ} placeholder={`Search ${title.toLowerCase()}…`} />}
            {data && <span className="a-muted a-small a-toolbar__count">{data.total} {data.total === 1 ? noun : `${noun}s`}</span>}
          </div>
        )}
        {error ? <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>
          : !data && loading ? <TableSkeleton cols={Math.min(5, cols.length + 1)} />
          : !items.length ? <Empty icon={icon} title={dq || tab ? 'Nothing matches' : `No ${noun}s yet`} text={dq || tab ? 'Try another search or filter.' : emptyText} action={!dq && !tab && canCreate && mayManage && <Button tone="primary" icon="plus" onClick={() => open(null)}>Add {noun}</Button>} />
          : (
            <div className={`a-tablewrap${loading ? ' is-loading' : ''}`}>
              <table className="a-table a-table--hover">
                <thead>
                  <tr>
                    {reorder && mayManage && <th style={{ width: 70 }}>Order</th>}
                    {cols.map((c) => <th key={c.label} className={c.className}>{c.label}</th>)}
                    <th className="r" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={it.id} onClick={() => mayManage && open(it)}>
                      {reorder && mayManage && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="a-rowactions">
                            <button type="button" className="a-iconbtn" disabled={i === 0 || !!dq || !!tab} onClick={() => move(i, -1)} aria-label="Move up"><Icon name="up" size={15} /></button>
                            <button type="button" className="a-iconbtn" disabled={i === items.length - 1 || !!dq || !!tab} onClick={() => move(i, 1)} aria-label="Move down"><Icon name="down" size={15} /></button>
                          </div>
                        </td>
                      )}
                      {cols.map((c) => <td key={c.label} className={c.className}>{c.render(it)}</td>)}
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <div className="a-rowactions">
                          {rowActions?.(it, reload)}
                          {mayManage && <button type="button" className="a-iconbtn" onClick={() => open(it)} aria-label="Edit"><Icon name="edit" size={16} /></button>}
                          {mayManage && <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => remove(it)} aria-label="Move to recycle bin"><Icon name="trash" size={16} /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {!reorder && data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? `Edit ${noun}` : `Add ${noun}`}
        wide={wide === true}
        footer={<><Button onClick={() => setEdit(null)}>Cancel</Button><Button tone="primary" loading={busy} onClick={save}>{edit?.id ? 'Save changes' : `Add ${noun}`}</Button></>}
      >
        {edit && (
          <form onSubmit={save}>
            <FormGrid fields={typeof fields === 'function' ? fields(edit.form) : fields} value={edit.form} onChange={(form) => setEdit((x) => ({ ...x, form }))} errors={errors} />
            <button type="submit" hidden />
          </form>
        )}
      </Modal>
    </>
  );
}
