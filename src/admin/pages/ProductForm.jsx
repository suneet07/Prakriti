// admin/pages/ProductForm.jsx
// -----------------------------------------------------------------------------
// Add / edit one product. Left: content (name, descriptions, highlights, SEO
// with a Google preview). Right: publish status, price & stock, category,
// photos (upload by AJAX, drag-free: click to add), personalisation options.
// Save sends only JSON; photos upload first and return their URL.
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { adminApi } from '../lib/adminApi.js';
import { useAdminAuth } from '../context/AdminAuth.jsx';
import Icon from '../components/Icon.jsx';
import { Button, Card, ErrorNote, Field, Skeleton, Toggle, useToast } from '../components/ui.jsx';
import { inr } from '../lib/format.js';

const EMPTY = {
  name: '', slug: '', sku: '', category: '', price: '', originalPrice: '', stock: '10', lowStockAt: '5', gstRate: 12, weight: '0.5',
  badge: '', shortDescription: '', description: '', features: '', tags: '', img: '', gallery: [], personalization: [],
  featured: false, status: 'draft', seoTitle: '', seoDescription: '', rating: 0, reviewCount: 0,
};

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 90);

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAdminAuth();
  const { data, loading, error } = useApi(isNew ? null : `/products/${id}`);
  const { data: cats } = useApi('/categories');
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const fileRef = useRef(null);
  const readOnly = !can(isNew ? 'products.create' : 'products.update');

  // Fill the form once the product arrives (arrays become one-per-line text).
  useEffect(() => {
    if (!data?.product) return;
    const p = data.product;
    setF({ ...EMPTY, ...p, features: (p.features || []).join('\n'), tags: (p.tags || []).join(', '), gallery: p.gallery || [] });
    setSlugTouched(true);
  }, [data]);

  // Default category for a new product.
  useEffect(() => { if (isNew && !f.category && cats?.items?.[0]) setF((x) => ({ ...x, category: cats.items[0].slug })); }, [cats, isNew, f.category]);

  const set = (k) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setF((x) => ({ ...x, [k]: v, ...(k === 'name' && !slugTouched ? { slug: slugify(v) } : {}) }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  /* Upload one or more photos; the first becomes the main photo. */
  const upload = async (files) => {
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('image', file);
        const d = await adminApi('/products/upload', { method: 'POST', body: fd });
        setF((x) => (x.img ? { ...x, gallery: [...x.gallery, d.url].slice(0, 8) } : { ...x, img: d.url }));
      }
      toast('Photo uploaded');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const makeMain = (url) => setF((x) => ({ ...x, img: url, gallery: [x.img, ...x.gallery.filter((g) => g !== url)].filter(Boolean) }));
  const removePhoto = (url) => setF((x) => (x.img === url ? { ...x, img: x.gallery[0] || '', gallery: x.gallery.slice(1) } : { ...x, gallery: x.gallery.filter((g) => g !== url) }));

  const save = async (statusOverride) => {
    setSaving(true);
    setErrors({});
    const body = {
      ...f,
      status: statusOverride || f.status,
      features: f.features.split('\n'),
      tags: String(f.tags).split(',').map((t) => t.trim()),
    };
    ['_id', 'id', '__v', 'createdAt', 'updatedAt', 'deletedAt'].forEach((k) => delete body[k]);
    try {
      const d = isNew
        ? await adminApi('/products', { method: 'POST', body })
        : await adminApi(`/products/${id}`, { method: 'PATCH', body });
      toast(isNew ? 'Product created' : 'Product saved');
      if (isNew) navigate(`/admin/products/${d.product._id}`, { replace: true });
      else setF((x) => ({ ...x, status: d.product.status }));
    } catch (e) {
      setErrors(e.details || {});
      toast.error(e.details ? 'Please fix the highlighted fields.' : e.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!isNew && loading && !data) return <div className="a-grid a-grid--detail"><Skeleton h={420} /><Skeleton h={420} /></div>;

  const off = Number(f.originalPrice) > Number(f.price) ? Math.round((1 - f.price / f.originalPrice) * 100) : 0;
  const photos = [f.img, ...f.gallery].filter(Boolean);

  return (
    <form className="a-pform" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="a-pagehead a-pagehead--sticky">
        <div>
          <Link to="/admin/products" className="a-back"><Icon name="back" size={16} /> Products</Link>
          <h1>{isNew ? 'New product' : f.name || 'Edit product'}</h1>
        </div>
        <div className="a-pagehead__actions">
          {!isNew && <a className="a-btn a-btn--ghost" href={`/product/${f.slug}`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} /><span>View on store</span></a>}
          {!readOnly && f.status !== 'active' && <Button onClick={() => save('draft')} loading={saving}>Save draft</Button>}
          {!readOnly && <Button tone="primary" type="submit" icon="check" loading={saving} onClick={(e) => { if (f.status !== 'active') { e.preventDefault(); save('active'); } }}>{f.status === 'active' ? 'Save changes' : 'Publish'}</Button>}
        </div>
      </div>

      <fieldset className="a-grid a-grid--detail" disabled={readOnly}>
        <div className="a-stack">
          <Card title="Details">
            <div className="a-form">
              <Field label="Product name" error={errors.name}><input className="a-input a-input--lg" value={f.name} onChange={set('name')} maxLength={120} required /></Field>
              <div className="a-form a-form--2">
                <Field label="URL slug" error={errors.slug} hint={`prakritik.in/product/${f.slug || '…'}`}>
                  <input className="a-input" value={f.slug} onChange={(e) => { setSlugTouched(true); set('slug')(slugify(e.target.value)); }} />
                </Field>
                <Field label="SKU" hint="Your stock code, e.g. PRK-0012"><input className="a-input" value={f.sku} onChange={set('sku')} maxLength={40} /></Field>
              </div>
              <Field label="Short description" hint={`${f.shortDescription.length}/300 · shown on cards and at the top of the product page`}>
                <textarea className="a-input" rows={2} value={f.shortDescription} onChange={set('shortDescription')} maxLength={300} />
              </Field>
              <Field label="Full description"><textarea className="a-input" rows={6} value={f.description} onChange={set('description')} maxLength={5000} /></Field>
              <Field label="Highlights" hint="One per line, up to 10 (shown as bullet points)"><textarea className="a-input" rows={3} value={f.features} onChange={set('features')} /></Field>
              <Field label="Tags" hint="Comma separated. Help the shop search find this product."><input className="a-input" value={f.tags} onChange={set('tags')} /></Field>
            </div>
          </Card>

          <Card title="Search engine listing" sub="How this product looks on Google">
            <div className="a-serp">
              <small>prakritik.in › product › {f.slug || '…'}</small>
              <b>{f.seoTitle || f.name || 'Product title'} | Prakritik</b>
              <p>{f.seoDescription || f.shortDescription || 'The short description is used when this is empty.'}</p>
            </div>
            <div className="a-form">
              <Field label="SEO title" hint={`${(f.seoTitle || '').length}/70 · 45–60 characters works best`}><input className="a-input" value={f.seoTitle} onChange={set('seoTitle')} maxLength={70} /></Field>
              <Field label="SEO description" hint={`${(f.seoDescription || '').length}/170 · 120–160 characters works best`}><textarea className="a-input" rows={2} value={f.seoDescription} onChange={set('seoDescription')} maxLength={170} /></Field>
            </div>
          </Card>
        </div>

        <div className="a-stack">
          <Card title="Publish">
            <div className="a-form">
              <Field label="Status">
                <select className="a-input" value={f.status} onChange={set('status')}>
                  <option value="draft">Draft (not on the store)</option><option value="active">Live on the store</option><option value="inactive">Hidden</option>
                </select>
              </Field>
              <Toggle checked={f.featured} onChange={set('featured')} label="Featured on the home page" />
              <Field label="Badge" hint="Small label on the card, e.g. New, Bestseller"><input className="a-input" value={f.badge} onChange={set('badge')} maxLength={20} /></Field>
            </div>
          </Card>

          <Card title="Photos" sub="JPG, PNG or WEBP up to 3 MB. The first photo is the main one.">
            {errors.img && <p className="a-field__error">{errors.img}</p>}
            <div className="a-photos">
              {photos.map((url) => (
                <figure key={url} className={url === f.img ? 'is-main' : ''}>
                  <img src={url} alt="" />
                  <figcaption>
                    {url !== f.img && <button type="button" onClick={() => makeMain(url)} title="Make main photo"><Icon name="sparkle" size={14} /></button>}
                    <button type="button" onClick={() => removePhoto(url)} title="Remove"><Icon name="close" size={14} /></button>
                  </figcaption>
                  {url === f.img && <span className="a-photos__main">Main</span>}
                </figure>
              ))}
              {photos.length < 9 && !readOnly && (
                <button type="button" className="a-photos__add" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? <span className="a-spin" /> : <Icon name="plus" size={22} />}
                  <span>{uploading ? 'Uploading…' : 'Add photo'}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files?.length && upload([...e.target.files])} />
          </Card>

          <Card title="Price & stock">
            <div className="a-form a-form--2">
              <Field label="Selling price (₹, incl. GST)" error={errors.price}><input className="a-input" type="number" min="1" step="1" value={f.price} onChange={set('price')} required /></Field>
              <Field label="MRP (₹)" error={errors.originalPrice} hint={off ? `${off}% off shown on the store` : 'Optional, shown struck through'}><input className="a-input" type="number" min="0" value={f.originalPrice} onChange={set('originalPrice')} /></Field>
              <Field label="Stock" error={errors.stock}><input className="a-input" type="number" min="0" value={f.stock} onChange={set('stock')} required /></Field>
              <Field label="Low stock alert at"><input className="a-input" type="number" min="0" value={f.lowStockAt} onChange={set('lowStockAt')} /></Field>
              <Field label="GST slab" error={errors.gstRate}>
                <select className="a-input" value={f.gstRate} onChange={(e) => set('gstRate')(Number(e.target.value))}>
                  {[0, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}
                </select>
              </Field>
              <Field label="Weight (kg)" hint="Default parcel weight for Shiprocket" error={errors.weight}><input className="a-input" type="number" min="0" step="0.05" value={f.weight} onChange={set('weight')} /></Field>
            </div>
            {Number(f.price) > 0 && <p className="a-muted a-small">GST inside {inr(f.price)}: {inr(Math.round((f.price - f.price / (1 + f.gstRate / 100)) * 100) / 100)}</p>}
          </Card>

          <Card title="Organise">
            <div className="a-form">
              <Field label="Category" error={errors.category}>
                <select className="a-input" value={f.category} onChange={set('category')}>
                  {cats?.items.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </Field>
              <p className="a-field__label">Personalisation the customer can add</p>
              {['names', 'message'].map((k) => (
                <Toggle key={k} checked={f.personalization.includes(k)} label={k === 'names' ? 'Names to engrave / print' : 'Gift message'}
                  onChange={(on) => set('personalization')(on ? [...f.personalization, k] : f.personalization.filter((x) => x !== k))} />
              ))}
            </div>
          </Card>
        </div>
      </fieldset>
    </form>
  );
}
