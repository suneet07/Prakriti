// admin/components/Layout.jsx
// -----------------------------------------------------------------------------
// The admin shell: sidebar (only the sections your role can open, grouped
// like the demo panel, foldable, with a "Find a page" filter), top bar (quick
// search, notification bell, light/dark switch, profile menu) and the page.
// The sidebar collapses into a slide-in drawer on phones.
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar, Button, Field, Modal, useToast } from './ui.jsx';
import { useAdminAuth } from '../context/AdminAuth.jsx';
import { adminApi } from '../lib/adminApi.js';
import { useDebounced } from '../hooks/useApi.js';
import { ago } from '../lib/format.js';
import { NAV, navActive } from './nav.js';

export { NAV, navActive, navFind } from './nav.js';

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

/* ---------- Brand mark (same sprout as the storefront logo) ---------- */
export const Sprout = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M19 33C10 32 5 24 6 13c8 1 14 7 13 20z" fill="var(--a-brand)" />
    <path d="M21 33c9-1 14-9 13-20-8 1-14 7-13 20z" fill="#6f8c5b" />
    <path d="M20 35V18" stroke="var(--a-brand)" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="20" cy="12" r="3.2" fill="#d8a23a" />
  </svg>
);

/* ---------- Notification bell ---------- */
function Bell({ count, onCount }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return undefined;
    adminApi('/notifications?limit=8').then((d) => { setItems(d.items); onCount(d.unread); }).catch(() => setItems([]));
    const off = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open, onCount]);
  const go = (n) => {
    if (!n.read) adminApi(`/notifications/${n.id}/read`, { method: 'POST' }).then(() => onCount(Math.max(0, count - 1))).catch(() => {});
    setOpen(false);
    if (n.link) navigate(n.link);
  };
  const readAll = async () => { await adminApi('/notifications/read-all', { method: 'POST' }).catch(() => {}); onCount(0); setItems((l) => l?.map((n) => ({ ...n, read: true }))); };
  return (
    <div className="adm-bell" ref={ref}>
      <button type="button" className="a-iconbtn" onClick={() => setOpen((o) => !o)} aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-expanded={open}>
        <Icon name="bell" />{count > 0 && <em>{count > 99 ? '99+' : count}</em>}
      </button>
      {open && (
        <div className="adm-pop" role="dialog" aria-label="Notifications">
          <div className="adm-pop__head"><b>Notifications</b>{count > 0 && <button type="button" className="a-link" onClick={readAll}>Mark all read</button>}</div>
          <ul className="adm-pop__list">
            {!items && <li className="a-pad"><span className="a-spin" /></li>}
            {items?.length === 0 && <li className="a-pad a-muted a-small">Nothing new.</li>}
            {items?.map((n) => (
              <li key={n.id} className={n.read ? '' : 'is-unread'}>
                <button type="button" onClick={() => go(n)}>
                  <span className="a-feed__icon"><Icon name={{ order: 'orders', quotation: 'quote', enquiry: 'enquiries', stock: 'box', review: 'reviews' }[n.type] || 'bell'} size={15} /></span>
                  <span><b>{n.title}</b><small>{n.body ? `${n.body} · ` : ''}{ago(n.createdAt)}</small></span>
                </button>
              </li>
            ))}
          </ul>
          <Link className="adm-pop__foot" to="/admin/notifications" onClick={() => setOpen(false)}>See all notifications</Link>
        </div>
      )}
    </div>
  );
}

/* Remember which sidebar groups are folded, per device. */
function useFolded() {
  const [folded, setFolded] = useState(() => { try { return JSON.parse(localStorage.getItem('prk_admin_nav') || '{}'); } catch { return {}; } });
  const toggle = (g) => setFolded((f) => { const n = { ...f, [g]: !f[g] }; try { localStorage.setItem('prk_admin_nav', JSON.stringify(n)); } catch { /* ignore */ } return n; });
  return [folded, toggle];
}

/* ---------- Shell ---------- */
export default function Layout({ theme, toggleTheme }) {
  const { staff, can, logout } = useAdminAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [qsOpen, setQsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [badges, setBadges] = useState({});
  const [find, setFind] = useState('');
  const [folded, toggleFold] = useFolded();
  const menuRef = useRef(null);
  const location = useLocation();
  const { pathname, search } = location;

  // Close the phone drawer / profile menu when the page changes.
  useEffect(() => { setNavOpen(false); setMenuOpen(false); }, [pathname, search]);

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

  // Sidebar counts: new orders, unread enquiries, pending RFQs, low stock,
  // unread notifications. Refreshed every 60 s and on page change.
  useEffect(() => {
    let live = true;
    const total = (p) => adminApi(p).then((d) => d.total ?? d.unread ?? 0).catch(() => 0);
    const load = async () => {
      const out = {};
      const jobs = [];
      if (can('orders.view')) jobs.push(total('/orders?status=placed&limit=1').then((n) => { out.orders = n; }));
      if (can('quotations.view')) jobs.push(total('/quotations?status=pending&limit=1').then((n) => { out.rfq = n; }));
      if (can('products.view')) jobs.push(total('/products?stock=low&limit=1').then((n) => { out.low = n; }));
      if (can('enquiries.view')) jobs.push(Promise.all([total('/enquiries/quotes?status=new&limit=1'), total('/enquiries/messages?handled=0&limit=1')]).then(([a, b]) => { out.inbox = a + b; }));
      jobs.push(adminApi('/notifications?limit=1').then((d) => { out.notif = d.unread; }).catch(() => {}));
      await Promise.all(jobs);
      if (live) setBadges(out);
    };
    load();
    const t = setInterval(load, 60000);
    window.addEventListener('prk-notif', load);
    return () => { live = false; clearInterval(t); window.removeEventListener('prk-notif', load); };
  }, [can, pathname]);

  const needle = find.trim().toLowerCase();
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm) && (!needle || i.label.toLowerCase().includes(needle) || g.group.toLowerCase().includes(needle))) })).filter((g) => g.items.length);

  return (
    <div className={`adm-shell${navOpen ? ' nav-open' : ''}`}>
      <aside className="adm-side" aria-label="Admin navigation">
        <Link className="adm-brand" to="/admin">
          <Sprout />
          <span><b>Prakritik</b><small>Admin · Sarvpriye Foundation</small></span>
        </Link>
        <div className="adm-side__find">
          <Icon name="search" size={15} />
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a page…" aria-label="Find a page in the menu" />
        </div>
        <nav className="adm-nav">
          {groups.map((g) => {
            const hasActive = g.items.some((i) => navActive(i, location));
            const closed = !needle && !hasActive && folded[g.group];
            return (
              <div key={g.group} className={`adm-nav__group${closed ? ' is-closed' : ''}`}>
                <button type="button" className="adm-nav__head" onClick={() => toggleFold(g.group)} aria-expanded={!closed}>
                  <span>{g.group}</span><Icon name="chevronDown" size={13} />
                </button>
                <div className="adm-nav__items">
                  {g.items.map((i) => (
                    <Link key={i.to} to={i.to} className={`adm-nav__link${navActive(i, location) ? ' is-active' : ''}`} aria-current={navActive(i, location) ? 'page' : undefined}>
                      <Icon name={i.icon} size={17} />
                      <span>{i.label}</span>
                      {i.badge && badges[i.badge] > 0 && <em>{badges[i.badge]}</em>}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          {!groups.length && <p className="adm-nav__none">No page called “{find}”.</p>}
        </nav>
        <a className="adm-side__store" href="/" target="_blank" rel="noreferrer"><Icon name="store" size={16} /><span>View store</span><Icon name="external" size={14} /></a>
      </aside>
      <div className="adm-scrim" onClick={() => setNavOpen(false)} />

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="a-iconbtn adm-top__menu" onClick={() => setNavOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <button type="button" className="adm-top__search" onClick={() => setQsOpen(true)}>
            <Icon name="search" size={16} /><span>Search orders, products, customers…</span><kbd>Ctrl K</kbd>
          </button>
          <div className="adm-top__right">
            <Bell count={badges.notif || 0} onCount={(n) => setBadges((b) => ({ ...b, notif: n }))} />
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
                  {can('credentials.view') && <Link role="menuitem" to="/admin/settings/credentials"><Icon name="key" />Login & credentials</Link>}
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
