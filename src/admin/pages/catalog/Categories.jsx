// admin/pages/Categories.jsx
// -----------------------------------------------------------------------------
// Categories: add / rename / reorder / hide, all in a side modal (AJAX).
// A category with products can't be deleted (move the products first).
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, Empty, ErrorNote, Field, Modal, PageHead, TableSkeleton, Toggle, useConfirm, useToast } from '../../components/ui.jsx';
import { SeoPanel, Upload } from '../../components/form.jsx';

const BLANK = { name: '', slug: '', description: '', image: '', seo: {}, active: true, sortOrder: 0 };

export default function Categories() {
  const { data, loading, error, reload } = useApi('/categories');
  const { can } = useAdminAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null); // category being edited (or BLANK)
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      if (edit.id) await adminApi(`/categories/${edit.id}`, { method: 'PATCH', body: edit });
      else await adminApi('/categories', { method: 'POST', body: edit });
      toast(edit.id ? 'Category saved' : 'Category added');
      setEdit(null);
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const remove = async (c) => {
    if (!(await confirm({ title: `Delete “${c.name}”?`, text: 'This cannot be undone.', confirmLabel: 'Delete' }))) return;
    try { await adminApi(`/categories/${c.id}`, { method: 'DELETE' }); toast('Category deleted'); reload(); } catch (e) { toast.error(e.message); }
  };
  const toggle = async (c, active) => {
    try { await adminApi(`/categories/${c.id}`, { method: 'PATCH', body: { active } }); toast(active ? 'Shown on the store' : 'Hidden from the store'); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHead title="Categories" sub="Shop filters, the menu and the home page use these." actions={can('categories.create') && <Button tone="primary" icon="plus" onClick={() => { setErr(''); setEdit({ ...BLANK }); }}>Add category</Button>} />
      <Card pad={false}>
        {error && <div className="a-pad"><ErrorNote onRetry={reload}>{error}</ErrorNote></div>}
        {!data && loading ? <TableSkeleton cols={4} /> : data?.items.length === 0 ? <Empty icon="categories" title="No categories yet" /> : data && (
          <table className="a-table">
            <thead><tr><th>Order</th><th>Category</th><th>Products</th><th>On store</th><th className="r">Actions</th></tr></thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td className="a-mono">{c.sortOrder}</td>
                  <td>
                    <span className="a-cellimg">
                      {c.image ? <img className="a-cellthumb" src={c.image} alt="" /> : <span className="a-cellthumb a-thumb"><Icon name="categories" size={16} /></span>}
                      <span><b>{c.name}</b><small>/shop?category={c.slug}{c.description ? ` · ${c.description}` : ''}</small></span>
                    </span>
                  </td>
                  <td><Link className="a-link" to={`/admin/products?category=${c.slug}`}>{c.count} product{c.count === 1 ? '' : 's'}</Link></td>
                  <td>{can('categories.update') ? <Toggle checked={c.active} onChange={(on) => toggle(c, on)} /> : <Badge tone={c.active ? 'ok' : 'muted'}>{c.active ? 'Shown' : 'Hidden'}</Badge>}</td>
                  <td className="r">
                    <span className="a-rowactions">
                      {can('categories.update') && <button type="button" className="a-iconbtn" onClick={() => { setErr(''); setEdit({ ...c }); }} aria-label="Edit"><Icon name="edit" /></button>}
                      {can('categories.delete') && <button type="button" className="a-iconbtn a-iconbtn--bad" disabled={c.count > 0} title={c.count ? 'Move its products first' : 'Delete'} onClick={() => remove(c)} aria-label="Delete"><Icon name="trash" /></button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit category' : 'New category'} wide
        footer={<><Button onClick={() => setEdit(null)}>Cancel</Button><Button tone="primary" loading={busy} onClick={save}>Save</Button></>}>
        {edit && (
          <div className="a-form">
            {err && <p className="a-field__error">{err}</p>}
            <div className="a-form--2">
              <Field label="Name"><input className="a-input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={60} /></Field>
              <Field label="Slug" hint="Leave empty to make one from the name. Changing it moves its products along."><input className="a-input" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            </div>
            <Field label="Short description"><input className="a-input" value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} maxLength={300} /></Field>
            <Field label="Category image"><Upload value={edit.image || ''} onChange={(image) => setEdit({ ...edit, image })} /></Field>
            <div className="a-form--2">
              <Field label="Position" hint="Lower numbers come first"><input className="a-input" type="number" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: e.target.value })} /></Field>
              <Field label="Visibility" className="a-field--toggle"><Toggle checked={edit.active} onChange={(on) => setEdit({ ...edit, active: on })} label="Show on the store" /></Field>
            </div>
            <div className="a-mt">
              <p className="a-eyebrow">Search engine listing</p>
              <SeoPanel value={edit.seo || {}} onChange={(seo) => setEdit({ ...edit, seo })} path={`/shop?category=${edit.slug || 'category'}`} fallback={{ title: edit.name, description: edit.description, image: edit.image }} />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
