// admin/components/Layout.jsx
// -----------------------------------------------------------------------------
// The admin shell: sidebar (only the sections your role can open), top bar
// (quick search, light/dark switch, profile menu) and the page in the middle.
// The sidebar collapses into a slide-in drawer on phones.
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar, Button, Field, Modal, useToast } from './ui.jsx';
import { useAdminAuth } from '../context/AdminAuth.jsx';
import { adminApi } from '../lib/adminApi.js';
import { useDebounced } from '../hooks/useApi.js';

/* Sidebar sections. `perm` = needed permission (any of a list). */
export const NAV = [
  { group: 'Overview', items: [
    { to: '/admin', label: 'Dashboard', icon: 'dashboard', perm: 'dashboard.view', end: true },
    { to: '/admin/reports', label: 'Reports', icon: 'reports', perm: 'reports.view' },
  ] },
  { group: 'Sales', items: [
    { to: '/admin/orders', label: 'Orders', icon: 'orders', perm: 'orders.view', badge: 'orders' },
    { to: '/admin/customers', label: 'Customers', icon: 'customers', perm: 'customers.view' },
    { to: '/admin/enquiries', label: 'Enquiries', icon: 'enquiries', perm: 'enquiries.view', badge: 'inbox' },
  ] },
  { group: 'Catalogue', items: [
    { to: '/admin/products', label: 'Products', icon: 'products', perm: 'products.view' },
    { to: '/admin/categories', label: 'Categories', icon: 'categories', perm: 'categories.view' },
    { to: '/admin/reviews', label: 'Reviews', icon: 'reviews', perm: 'reviews.view' },
  ] },
  { group: 'Team & settings', items: [
    { to: '/admin/staff', label: 'Staff', icon: 'staff', perm: 'staff.view' },
    { to: '/admin/roles', label: 'Roles & permissions', icon: 'roles', perm: 'roles.view' },
    { to: '/admin/settings', label: 'Settings', icon: 'settings', perm: 'settings.view' },
    { to: '/admin/activity', label: 'Activity log', icon: 'activity', perm: 'activity.view' },
  ] },
];

/* ---------- Quick search (Ctrl / Cmd + K) ---------- */
function QuickSearch({ open, onClose }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [active, setActive] = useState(0);
  const dq = useDebounced(q, 200);
  const navigate = useNavigate();
  const { can } = useAdminAuth();

  // Pages you can jump to (filtered by the text too).
  const pages = NAV.flatMap((g) => g.items).filter((i) => can(i.perm) && i.label.toLowerCase().includes(q.trim().toLowerCase()));

  useEffect(() => {
    if (!open) { setQ(''); setRes(null); }
  }, [open]);

  useEffect(() => {
    if (dq.trim().length < 2) { setRes(null); return; }
    let live = true;
    adminApi(`/search?q=${encodeURIComponent(dq)}`).then((d) => live && setRes(d)).catch(() => {});
    return () => { live = false; };
  }, [dq]);

  const results = [
    ...pages.slice(0, 5).map((p) => ({ key: p.to, title: p.label, sub: 'Page', icon: p.icon, go: p.to })),
    ...(res?.orders ?? []).map((o) => ({ key: `o${o.id}`, title: o.title, sub: o.sub, icon: 'orders', go: `/admin/orders/${o.id}` })),
    ...(res?.products ?? []).map((p) => ({ key: `p${p.id}`, title: p.title, sub: p.sub, icon: 'products', go: `/admin/products/${p.id}` })),
    ...(res?.customers ?? []).map((c) => ({ key: `c${c.id}`, title: c.title, sub: c.sub, icon: 'customers', go: `/admin/customers/${c.id}` })),
  ];

  useEffect(() => setActive(0), [q, res]);

  const pick = (r) => { navigate(r.go); onClose(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === 'Enter' && results[active]) pick(results[active]);
  };

  return (
    <Modal open={open} onClose={onClose} title="Quick search">
      <div className="a-qs">
        <div className="a-search a-search--big">
          <Icon name="search" />
          <input className="a-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Order number, customer, product, page…" />
        </div>
        <ul className="a-qs__list">
          {results.map((r, i) => (
            <li key={r.key}>
              <button type="button" className={i === active ? 'is-active' : ''} onMouseEnter={() => setActive(i)} onClick={() => pick(r)}>
                <Icon name={r.icon} /><span><b>{r.title}</b><small>{r.sub}</small></span>
              </button>
            </li>
          ))}
          {q.trim().length >= 2 && res && results.length === 0 && <li className="a-qs__none">Nothing found for “{q}”.</li>}
        </ul>
        <p className="a-qs__hint"><kbd>↑</kbd><kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</p>
      </div>
    </Modal>
  );
}

/* ---------- Change own password ---------- */
function PasswordModal({ open, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!open) { setF({ current: '', next: '', again: '' }); setErr({}); } }, [open]);
  const save = async (e) => {
    e.preventDefault();
    if (f.next !== f.again) return setErr({ again: 'The two new passwords are different.' });
    setBusy(true);
    try {
      await adminApi('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } });
      toast('Password changed');
      onClose();
    } catch (ex) {
      setErr(ex.details || { current: ex.message });
    } finally {
      setBusy(false);
    }
  };
  const input = (k, label) => (
    <Field label={label} error={err[k]}>
      <input className="a-input" type="password" autoComplete={k === 'current' ? 'current-password' : 'new-password'} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required />
    </Field>
  );
  return (
    <Modal open={open} onClose={onClose} title="Change your password">
      <form className="a-form" onSubmit={save}>
        {input('current', 'Current password')}
        {input('next', 'New password (8+ characters)')}
        {input('again', 'New password again')}
        <div className="a-form__actions"><Button onClick={onClose}>Cancel</Button><Button tone="primary" type="submit" loading={busy}>Save password</Button></div>
      </form>
    </Modal>
  );
}

/* ---------- Shell ---------- */
export default function Layout({ theme, toggleTheme }) {
  const { staff, can, logout } = useAdminAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [qsOpen, setQsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [badges, setBadges] = useState({});
  const menuRef = useRef(null);
  const { pathname } = useLocation();

  // Close the phone drawer / profile menu when the page changes.
  useEffect(() => { setNavOpen(false); setMenuOpen(false); }, [pathname]);

  // Ctrl/Cmd + K opens quick search from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setQsOpen(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Close the profile menu on outside click.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const off = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [menuOpen]);

  // Sidebar badges: new orders + unread enquiries (refreshed every 60 s).
  useEffect(() => {
    let live = true;
    const load = async () => {
      const out = {};
      if (can('orders.view')) out.orders = (await adminApi('/orders?status=placed&limit=1').catch(() => null))?.total;
      if (can('enquiries.view')) {
        const [q, m] = await Promise.all([adminApi('/enquiries/quotes?status=new&limit=1').catch(() => null), adminApi('/enquiries/messages?handled=0&limit=1').catch(() => null)]);
        out.inbox = (q?.total || 0) + (m?.total || 0);
      }
      if (live) setBadges(out);
    };
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, [can, pathname]);

  return (
    <div className={`adm-shell${navOpen ? ' nav-open' : ''}`}>
      <aside className="adm-side" aria-label="Admin navigation">
        <a className="adm-brand" href="/admin">
          <span className="adm-brand__mark"><Icon name="leaf" size={20} /></span>
          <span><b>Prakritik</b><small>Admin panel</small></span>
        </a>
        <button type="button" className="adm-side__search" onClick={() => setQsOpen(true)}>
          <Icon name="search" size={16} /><span>Search</span><kbd>Ctrl K</kbd>
        </button>
        <nav className="adm-nav">
          {NAV.map((g) => {
            const items = g.items.filter((i) => can(i.perm));
            if (!items.length) return null;
            return (
              <div key={g.group} className="adm-nav__group">
                <p>{g.group}</p>
                {items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `adm-nav__link${isActive ? ' is-active' : ''}`}>
                    <Icon name={i.icon} />
                    <span>{i.label}</span>
                    {i.badge && badges[i.badge] > 0 && <em>{badges[i.badge]}</em>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <a className="adm-side__store" href="/" target="_blank" rel="noreferrer"><Icon name="store" /><span>View store</span></a>
      </aside>
      <div className="adm-scrim" onClick={() => setNavOpen(false)} />

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="a-iconbtn adm-top__menu" onClick={() => setNavOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <button type="button" className="adm-top__search" onClick={() => setQsOpen(true)}>
            <Icon name="search" size={16} /><span>Search orders, products, customers…</span><kbd>Ctrl K</kbd>
          </button>
          <div className="adm-top__right">
            <button type="button" className="a-iconbtn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <div className="adm-profile" ref={menuRef}>
              <button type="button" className="adm-profile__btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
                <Avatar name={staff?.name} size={32} />
                <span><b>{staff?.name}</b><small>{staff?.roleName}</small></span>
              </button>
              {menuOpen && (
                <div className="adm-profile__menu" role="menu">
                  <p className="adm-profile__email">{staff?.email}</p>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setPwOpen(true); }}><Icon name="lock" />Change password</button>
                  <a role="menuitem" href="/" target="_blank" rel="noreferrer"><Icon name="store" />View store</a>
                  <button type="button" role="menuitem" className="is-danger" onClick={logout}><Icon name="logout" />Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="adm-page">
          <Outlet />
        </main>
      </div>

      <QuickSearch open={qsOpen} onClose={() => setQsOpen(false)} />
      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}
