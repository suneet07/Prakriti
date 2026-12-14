// admin/components/ui.jsx
// -----------------------------------------------------------------------------
// Building blocks used by every admin page, so all screens look and behave
// the same. Styles live in admin.css (class names start with "a-").
//
//   <Button tone="primary|ghost|danger" icon="plus" loading>Save</Button>
//   <Badge tone="ok|warn|bad|info|violet|muted">Paid</Badge>
//   <StatusBadge status="shipped" /> <PayBadge status="paid" />
//   <Card title="Orders" action={...}>...</Card>
//   <Modal open onClose title>...</Modal>,  useConfirm() -> confirm({...})
//   <Field label error hint><input className="a-input" /></Field>
//   <Toggle checked onChange label />
//   <Pagination page pages onPage />,  <Empty icon title text />,  <Skeleton h />
//   useToast() -> toast('Saved'), toast.error('Failed')
// -----------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { navFind } from './nav.js';
import Icon from './Icon.jsx';
import { ORDER_STATUS, PAYMENT_STATUS } from '../lib/format.js';

/* ---------- Button ---------- */
export function Button({ tone = 'ghost', icon, loading, children, className = '', size, ...rest }) {
  return (
    <button
      type="button"
      className={`a-btn a-btn--${tone}${size ? ` a-btn--${size}` : ''}${loading ? ' is-loading' : ''} ${className}`}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? <span className="a-spin" aria-hidden="true" /> : icon && <Icon name={icon} size={16} />}
      {children && <span>{children}</span>}
    </button>
  );
}

/* ---------- Badges ---------- */
export const Badge = ({ tone = 'muted', children, dot = true }) => (
  <span className={`a-badge a-badge--${tone}`}>{dot && <i />}{children}</span>
);
export const StatusBadge = ({ status }) => {
  const s = ORDER_STATUS[status] ?? { label: status, tone: 'muted' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};
export const PayBadge = ({ status }) => {
  const s = PAYMENT_STATUS[status] ?? { label: status, tone: 'muted' };
  return <Badge tone={s.tone} dot={false}>{s.label}</Badge>;
};

/* ---------- Card ---------- */
export function Card({ title, sub, action, children, className = '', pad = true }) {
  return (
    <section className={`a-card ${pad ? '' : 'a-card--flush'} ${className}`}>
      {(title || action) && (
        <header className="a-card__head">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <p>{sub}</p>}
          </div>
          {action && <div className="a-card__action">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/* ---------- Page header ----------
   Editorial: a small ruled label (the menu group, e.g. "Marketing & SEO")
   over a big display title, like the storefront's section headings. */
export function PageHead({ title, sub, actions, back, label }) {
  const loc = useLocation();
  const group = label ?? navFind(loc)?.group;
  return (
    <div className="a-pagehead">
      <div>
        {back}
        {group && !back && <p className="a-label">{group}</p>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="a-pagehead__actions">{actions}</div>}
    </div>
  );
}

/* ---------- Form bits ---------- */
export function Field({ label, error, hint, children, className = '' }) {
  return (
    <label className={`a-field ${error ? 'has-error' : ''} ${className}`}>
      {label && <span className="a-field__label">{label}</span>}
      {children}
      {error ? <span className="a-field__error">{error}</span> : hint ? <span className="a-field__hint">{hint}</span> : null}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className={`a-toggle${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="a-toggle__track"><span /></span>
      {label && <span className="a-toggle__label">{label}</span>}
    </label>
  );
}

/* ---------- Pagination ---------- */
export function Pagination({ page, pages, total, onPage }) {
  if (!pages || pages <= 1) return total ? <p className="a-pager__total">{total} result{total === 1 ? '' : 's'}</p> : null;
  return (
    <nav className="a-pager" aria-label="Pages">
      <span className="a-pager__total">{total} results</span>
      <Button size="sm" icon="back" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page" />
      <span className="a-pager__n">Page {page} of {pages}</span>
      <Button size="sm" icon="chevron" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page" />
    </nav>
  );
}

/* ---------- Empty / loading / error ---------- */
export const Empty = ({ icon = 'box', title, text, action }) => (
  <div className="a-empty">
    <span className="a-empty__icon"><Icon name={icon} size={26} /></span>
    <h4>{title}</h4>
    {text && <p>{text}</p>}
    {action}
  </div>
);
export const Skeleton = ({ h = 16, w = '100%', r = 8 }) => <span className="a-skel" style={{ height: h, width: w, borderRadius: r }} />;
export const ErrorNote = ({ children, onRetry }) => (
  <div className="a-note a-note--bad"><Icon name="alert" /> <span>{children}</span>{onRetry && <Button size="sm" onClick={onRetry}>Retry</Button>}</div>
);
export const TableSkeleton = ({ rows = 6, cols = 5 }) => (
  <div className="a-tskel">{Array.from({ length: rows }, (_, i) => <div key={i}>{Array.from({ length: cols }, (__, j) => <Skeleton key={j} h={14} w={`${50 + ((i * 7 + j * 13) % 45)}%`} />)}</div>)}</div>
);

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('input, select, textarea, button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="adm-portal">
      <div className="a-modal__backdrop" onMouseDown={onClose} />
      <div className={`a-modal${wide ? ' a-modal--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <header className="a-modal__head">
          <h3>{title}</h3>
          <button type="button" className="a-iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </header>
        <div className="a-modal__body">{children}</div>
        {footer && <footer className="a-modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

/* ---------- Confirm dialog (promise based) ---------- */
const ConfirmCtx = createContext(null);
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null); // { title, text, confirmLabel, tone, resolve }
  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = (v) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        title={state?.title}
        footer={<><Button onClick={() => close(false)}>Cancel</Button><Button tone={state?.tone || 'danger'} onClick={() => close(true)}>{state?.confirmLabel || 'Confirm'}</Button></>}
      >
        <p className="a-muted">{state?.text}</p>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

/* ---------- Toasts ---------- */
const ToastCtx = createContext(null);
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setList((l) => [...l, { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), tone === 'bad' ? 6000 : 3200);
  }, []);
  const [toast] = useState(() => {
    const t = (text) => push(text, 'ok');
    t.error = (text) => push(text, 'bad');
    t.info = (text) => push(text, 'info');
    return t;
  });
  useEffect(() => { toast.push = push; }, [toast, push]);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      {createPortal(
        <div className="adm-portal a-toasts" role="status" aria-live="polite">
          {list.map((t) => (
            <div key={t.id} className={`a-toast a-toast--${t.tone}`}>
              <Icon name={t.tone === 'bad' ? 'alert' : 'check'} size={16} />
              <span>{t.text}</span>
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- Tabs (filter chips) ---------- */
export function Tabs({ value, onChange, items }) {
  return (
    <div className="a-tabs" role="tablist">
      {items.map((it) => (
        <button key={it.value} type="button" role="tab" aria-selected={value === it.value} className={value === it.value ? 'is-on' : ''} onClick={() => onChange(it.value)}>
          {it.label}
          {it.count !== undefined && <span>{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Search input ----------
   Debounced (client review 2026-12-14): the box updates instantly while
   typing, but onChange (which reloads the list from the API) only fires once
   the user pauses for 300 ms, instead of on every key press. Clearing the box
   (the "x" in a search field) applies straight away. */
export function SearchInput({ value, onChange, placeholder = 'Search…', autoFocus, delay = 300 }) {
  const [text, setText] = useState(value ?? '');
  const last = useRef(value ?? '');
  // Follow outside changes (e.g. tabs that reset the search).
  useEffect(() => { if ((value ?? '') !== last.current) { last.current = value ?? ''; setText(value ?? ''); } }, [value]);
  useEffect(() => {
    if (text === last.current) return undefined;
    const t = setTimeout(() => { last.current = text; onChange(text); }, text ? delay : 0);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="a-search">
      <Icon name="search" size={16} />
      <input className="a-input" type="search" value={text} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

/* ---------- Avatar ---------- */
export const Avatar = ({ name, src, size = 34 }) =>
  src ? <img className="a-avatar" src={src} alt="" width={size} height={size} referrerPolicy="no-referrer" />
      : <span className="a-avatar" style={{ width: size, height: size }}>{(name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;
