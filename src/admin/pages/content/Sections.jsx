// admin/pages/Sections.jsx
// -----------------------------------------------------------------------------
// The simple content sections, each described as data for <ResourcePage>:
//
//   Coupons ............ Marketing & SEO > Coupons            (/api/admin/coupons)
//   Attributes ......... Catalog > Attributes & Variations    (/api/admin/attributes)
//   Banners ............ Storefront > Banners (home slider)   (/api/admin/banners)
//   Menus .............. Storefront > Menus (header, footer)  (/api/admin/menus)
//   Partners, Team ..... Storefront > Partners / Team         (/api/admin/partners, /team)
//   BlogCategories ..... Storefront > Blog categories         (/api/admin/blog/categories)
//   BlogPosts, CmsPages  lists; editing opens the full-page editor (Editors.jsx)
//
// Field lists follow the demo panel's forms, so nothing from the reference
// admin is missing.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ResourcePage, { StateBadge } from '../../components/ResourcePage.jsx';
import { Badge, Tabs } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { adminApi } from '../../lib/adminApi.js';
import { date, inr } from '../../lib/format.js';

const STATUS = { key: 'status', label: 'Status', type: 'select', options: [['active', 'Active'], ['inactive', 'Inactive']] };
const ORDER = { key: 'sortOrder', label: 'Sort order', type: 'number', hint: 'Smaller numbers come first.' };
const ACTIVE_TABS = [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }];
const Thumb = ({ src }) => (src ? <img className="a-cellthumb" src={src} alt="" /> : <span className="a-cellthumb a-thumb" />);

/* ---------- Coupons ---------- */
export function Coupons() {
  const now = Date.now();
  const state = (c) => {
    if (!c.active) return <Badge tone="muted">Off</Badge>;
    if (c.validUntil && new Date(c.validUntil) < now) return <Badge tone="bad">Expired</Badge>;
    if (c.validFrom && new Date(c.validFrom) > now) return <Badge tone="info">Scheduled</Badge>;
    if (c.maxUses && c.uses >= c.maxUses) return <Badge tone="warn">Used up</Badge>;
    return <Badge tone="ok">Live</Badge>;
  };
  return (
    <ResourcePage
      title="Coupons" noun="coupon" endpoint="/coupons" manage="coupons.manage" icon="tag"
      sub="Discount codes customers type at checkout. Checked on the server, so a code can never be over-used."
      emptyText="Create a code like DIWALI10 for 10% off."
      columns={[
        { label: 'Code', render: (c) => <span className="a-codechip">{c.code}</span> },
        { label: 'Discount', render: (c) => (c.type === 'percent' ? `${c.value}% off${c.maxDiscount ? ` (max ${inr(c.maxDiscount)})` : ''}` : `${inr(c.value)} off`) },
        { label: 'Min. order', render: (c) => (c.minOrder ? inr(c.minOrder) : '—') },
        { label: 'Used', render: (c) => `${c.uses || 0}${c.maxUses ? ` / ${c.maxUses}` : ''}` },
        { label: 'Valid', render: (c) => (c.validFrom || c.validUntil ? `${c.validFrom ? date(c.validFrom) : 'now'} → ${c.validUntil ? date(c.validUntil) : 'no end'}` : 'Always') },
        { label: 'State', render: state },
      ]}
      defaults={{ code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0, maxUses: 0, perCustomer: 1, active: true, description: '' }}
      fields={(f) => [
        { key: 'code', label: 'Code', required: true, placeholder: 'DIWALI10', hint: 'Letters, numbers, - or _. Saved in capitals.' },
        { key: 'type', label: 'Type', type: 'select', options: [['percent', 'Percentage off'], ['fixed', 'Fixed amount off (₹)']] },
        { key: 'value', label: f.type === 'percent' ? 'Percent off' : 'Amount off (₹)', type: 'number', max: f.type === 'percent' ? 100 : undefined, required: true },
        { key: 'maxDiscount', label: 'Maximum discount (₹)', type: 'number', hint: '0 = no cap', show: (x) => x.type === 'percent' },
        { key: 'minOrder', label: 'Minimum order (₹)', type: 'number', hint: '0 = any order' },
        { key: 'maxUses', label: 'Total uses allowed', type: 'number', hint: '0 = unlimited' },
        { key: 'perCustomer', label: 'Uses per customer', type: 'number', hint: '0 = unlimited (counted by email / phone)' },
        { key: 'validFrom', label: 'Valid from', type: 'datetime' },
        { key: 'validUntil', label: 'Valid until', type: 'datetime' },
        { key: 'description', label: 'Description (internal)', type: 'textarea', span: 'full', rows: 2 },
        { key: 'active', label: 'Status', type: 'toggle', toggleLabel: 'Coupon is on' },
      ]}
    />
  );
}

/* ---------- Attributes & variations ---------- */
export function Attributes() {
  return (
    <ResourcePage
      title="Attributes & variations" noun="attribute" endpoint="/attributes" manage="attributes.manage" icon="layers"
      sub="Colours, sizes, materials … Link them to products in the product editor."
      tabs={ACTIVE_TABS} reorder
      columns={[
        { label: 'Name', render: (a) => <b>{a.name}</b> },
        { label: 'Type', render: (a) => (a.type === 'color' ? 'Colour swatch' : 'Option') },
        { label: 'Values', render: (a) => (
          <div className="a-chips">
            {a.values.slice(0, 8).map((v) => <span key={v.slug} className="a-chip">{v.color && <i style={{ background: v.color }} />}{v.label}</span>)}
            {a.values.length > 8 && <span className="a-muted a-small">+{a.values.length - 8}</span>}
          </div>
        ) },
        { label: 'Status', render: (a) => <StateBadge value={a.status} /> },
      ]}
      defaults={{ name: '', type: 'option', status: 'active', values: [{ label: '', color: '' }] }}
      wide
      fields={(f) => [
        { key: 'name', label: 'Name', required: true, placeholder: 'Colour, Size, Material' },
        { key: 'type', label: 'Type', type: 'select', options: [['option', 'Option (text)'], ['color', 'Colour swatch']] },
        STATUS, ORDER,
        { key: 'values', label: 'Values', type: 'rows', addLabel: 'Add value', fields: f.type === 'color'
          ? [{ key: 'label', label: 'Label', placeholder: 'Indigo' }, { key: 'color', label: 'Colour', type: 'color' }]
          : [{ key: 'label', label: 'Label', placeholder: 'Large' }] },
      ]}
    />
  );
}

/* Products for the banner "linked product" dropdown. */
function useProductOptions() {
  const [opts, setOpts] = useState([['', 'None']]);
  useEffect(() => {
    adminApi('/products?limit=200&sort=name').then((d) => setOpts([['', 'None'], ...d.items.map((p) => [p.slug, p.name])])).catch(() => {});
  }, []);
  return opts;
}

/* ---------- Banners (home slider) ---------- */
export function Banners() {
  const products = useProductOptions();
  return (
    <ResourcePage
      title="Banners" noun="banner" endpoint="/banners" manage="content.manage" icon="banner"
      sub="Slides of the home hero. Drag the order with the arrows; inactive or out-of-date banners are hidden."
      tabs={ACTIVE_TABS} reorder wide
      columns={[
        { label: 'Banner', render: (b) => <div className="a-cellimg"><Thumb src={b.image} /><div><b>{b.title || b.offerTitle || 'Untitled'}</b><small>{[b.eyebrow, b.kicker].filter(Boolean).join(' · ')}</small></div></div> },
        { label: 'Buttons', render: (b) => [b.primaryText, b.secondaryText].filter(Boolean).join(' / ') || '—' },
        { label: 'Theme', render: (b) => <span className="a-swatch" style={{ background: b.theme }} title={b.theme} /> },
        { label: 'Status', render: (b) => <StateBadge value={b.status} /> },
      ]}
      defaults={{ status: 'active', theme: '#1f3d2c', primaryText: 'Shop now', primaryUrl: '/shop' }}
      fields={[
        { type: 'heading', label: 'Text', hint: 'Every field is optional except the main title (or a linked product).' },
        { key: 'eyebrow', label: 'Eyebrow', placeholder: 'New collection' },
        { key: 'kicker', label: 'Kicker', placeholder: 'Handwoven in Bihar' },
        { key: 'title', label: 'Main title', span: 'full', placeholder: 'Baskets that carry a story' },
        { key: 'description', label: 'Description', type: 'textarea', span: 'full', rows: 2 },
        { key: 'offerTitle', label: 'Offer title', placeholder: 'Festive offer' },
        { key: 'offerPrice', label: 'Offer price (₹)', type: 'number' },
        { key: 'seasonYear', label: 'Season year', placeholder: '2026' },
        { key: 'seasonText', label: 'Season text', placeholder: 'Winter edit' },
        { key: 'product', label: 'Linked product', type: 'select', options: products, hint: 'Optional: fills image and price from the product.' },
        { key: 'theme', label: 'Theme colour', type: 'color' },
        { type: 'heading', label: 'Buttons' },
        { key: 'primaryText', label: 'Primary button text' },
        { key: 'primaryUrl', label: 'Primary button link', placeholder: '/shop' },
        { key: 'secondaryText', label: 'Secondary button text' },
        { key: 'secondaryUrl', label: 'Secondary button link', placeholder: '/about' },
        { type: 'heading', label: 'Media & schedule' },
        { key: 'image', label: 'Image', type: 'image' },
        { key: 'imageAlt', label: 'Image alt text', span: 'full', hint: 'Describe the picture for screen readers and Google.' },
        { key: 'video', label: 'Background video (optional)', type: 'video' },
        { key: 'startsAt', label: 'Show from', type: 'datetime' },
        { key: 'endsAt', label: 'Show until', type: 'datetime' },
        STATUS, ORDER,
      ]}
    />
  );
}

/* ---------- Menus ---------- */
export function Menus() {
  const [locations, setLocations] = useState({});
  const [loc, setLoc] = useState('header_main');
  useEffect(() => { adminApi('/menu-locations').then((d) => setLocations(d.locations)).catch(() => {}); }, []);
  const label = (k) => (typeof locations[k] === 'string' ? locations[k] : locations[k]?.label || k);
  return (
    <>
      <ResourcePage
        key={loc}
        title="Menus" noun="menu link" endpoint="/menus" manage="content.manage" icon="nav"
        sub="Header navigation and every footer column. Empty menus fall back to the built-in links."
        query={`location=${loc}`} reorder search={false}
        headActions={Object.keys(locations).length > 0 && <Tabs value={loc} onChange={setLoc} items={Object.keys(locations).map((k) => ({ value: k, label: label(k).replace(/^Footer: /, 'Footer · ') }))} />}
        columns={[
          { label: 'Title', render: (m) => <b>{m.title}</b> },
          { label: 'Link', render: (m) => <span className="a-mono">{m.url}</span> },
          { label: 'Opens', render: (m) => (m.newTab ? 'New tab' : 'Same tab') },
          { label: 'Status', render: (m) => <StateBadge value={m.status} /> },
        ]}
        defaults={{ title: '', url: '/', location: loc, status: 'active', newTab: false }}
        fields={[
          { key: 'title', label: 'Title', required: true },
          { key: 'url', label: 'Link', required: true, placeholder: '/shop or https://…' },
          { key: 'location', label: 'Menu', type: 'select', options: Object.keys(locations).map((k) => [k, label(k)]) },
          STATUS, ORDER,
          { key: 'newTab', label: 'Open in', type: 'toggle', toggleLabel: 'New tab' },
        ]}
      />
    </>
  );
}

/* ---------- Partners ---------- */
export function Partners() {
  return (
    <ResourcePage
      title="Partners" noun="partner" endpoint="/partners" manage="content.manage" icon="handshake"
      sub="Logos of NGOs, buyers and supporters shown on the About page." tabs={ACTIVE_TABS} reorder
      columns={[
        { label: 'Partner', render: (p) => <div className="a-cellimg"><Thumb src={p.logo} /><b>{p.name}</b></div> },
        { label: 'Website', render: (p) => (p.url ? <a className="a-link" href={p.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{p.url.replace(/^https?:\/\//, '')}</a> : '—') },
        { label: 'Status', render: (p) => <StateBadge value={p.status} /> },
      ]}
      defaults={{ name: '', status: 'active' }}
      fields={[{ key: 'name', label: 'Name', required: true }, { key: 'url', label: 'Website', type: 'url', placeholder: 'https://' }, { key: 'logo', label: 'Logo', type: 'image' }, STATUS, ORDER]}
    />
  );
}

/* ---------- Team ---------- */
export function Team() {
  return (
    <ResourcePage
      title="Team" noun="team member" endpoint="/team" manage="content.manage" icon="users"
      sub="The people behind Prakritik, shown on the About page." tabs={ACTIVE_TABS} reorder
      columns={[
        { label: 'Person', render: (p) => <div className="a-cellimg"><Thumb src={p.image} /><div><b>{p.name}</b><small>{p.role}</small></div></div> },
        { label: 'Bio', render: (p) => <span className="a-clip">{p.bio || '—'}</span> },
        { label: 'Status', render: (p) => <StateBadge value={p.status} /> },
      ]}
      defaults={{ name: '', role: '', status: 'active' }}
      fields={[{ key: 'name', label: 'Name', required: true }, { key: 'role', label: 'Role', placeholder: 'Founder' }, { key: 'bio', label: 'Short bio', type: 'textarea', span: 'full', rows: 4 }, { key: 'image', label: 'Photo', type: 'image' }, STATUS, ORDER]}
    />
  );
}

/* ---------- Blog categories ---------- */
export function BlogCategories() {
  return (
    <ResourcePage
      title="Blog categories" noun="category" endpoint="/blog/categories" manage="blog.manage" icon="layers"
      sub="Group journal posts. Each category gets its own page and SEO fields." tabs={ACTIVE_TABS}
      columns={[
        { label: 'Name', render: (c) => <b>{c.name}</b> },
        { label: 'Slug', render: (c) => <span className="a-mono">/journal?category={c.slug}</span> },
        { label: 'Status', render: (c) => <StateBadge value={c.status} /> },
      ]}
      defaults={{ name: '', status: 'active', seo: {} }}
      fields={[
        { key: 'name', label: 'Name', required: true }, { key: 'slug', label: 'Slug', hint: 'Empty = made from the name' },
        { key: 'description', label: 'Description', type: 'textarea', span: 'full' }, STATUS, ORDER,
      ]}
    />
  );
}

/* ---------- Blog posts (list; editor is a full page) ---------- */
export function BlogPosts() {
  return (
    <ResourcePage
      title="Blog posts" noun="post" endpoint="/blog/posts" manage="blog.manage" icon="pen"
      sub="The journal. Drafts stay hidden until published."
      tabs={[{ value: 'published', label: 'Published' }, { value: 'draft', label: 'Drafts' }, { value: 'archived', label: 'Archived' }]}
      editPath={(p) => (p ? `/admin/blog/${p.id}` : '/admin/blog/new')}
      columns={[
        { label: 'Post', render: (p) => <div className="a-cellimg"><Thumb src={p.image} /><div><b>{p.title}</b><small>/journal/{p.slug}</small></div></div> },
        { label: 'Categories', render: (p) => p.categories?.join(', ') || '—' },
        { label: 'Author', render: (p) => p.author || '—' },
        { label: 'Date', render: (p) => (p.publishedAt ? date(p.publishedAt) : '—') },
        { label: 'Status', render: (p) => <StateBadge value={p.status} /> },
      ]}
    />
  );
}

/* ---------- CMS pages (list; editor is a full page) ---------- */
export function CmsPages() {
  return (
    <ResourcePage
      title="CMS pages" noun="page" endpoint="/pages" manage="content.manage" icon="file"
      sub="Policies and other text pages. A page with the slug of a built-in page (e.g. shipping-policy) replaces it."
      tabs={[{ value: 'active', label: 'Live' }, { value: 'draft', label: 'Drafts' }, { value: 'inactive', label: 'Hidden' }]}
      editPath={(p) => (p ? `/admin/pages/${p.id}` : '/admin/pages/new')}
      columns={[
        { label: 'Page', render: (p) => <div><b>{p.title}</b><small>/pages/{p.slug}</small></div> },
        { label: 'Updated', render: (p) => date(p.updatedAt) },
        { label: 'Status', render: (p) => <StateBadge value={p.status} /> },
      ]}
      rowActions={(p) => <Link className="a-iconbtn" to={`/pages/${p.slug}`} target="_blank" aria-label="Open on the store" onClick={(e) => e.stopPropagation()}><Icon name="external" size={16} /></Link>}
    />
  );
}
