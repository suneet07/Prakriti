// components/shared/Select.jsx
// -----------------------------------------------------------------------------
// A styled dropdown that replaces the browser's native <select> menu.
//
// Why: the native menu is drawn by Windows / Android / iOS and can't be styled,
// so it looked out of place (client review 2026-12-14: "the drop down menu UI
// is off"). This one matches the site: rounded panel, soft shadow, a tick on
// the selected option, forest-green hover.
//
// Usage:
//   <Select
//     value={sort}
//     onChange={(v) => setSort(v)}
//     options={[{ value: 'featured', label: 'Featured' }, ...]}
//     label="Sort by"          // accessible name (also shown when showLabel)
//     placeholder="Choose..."  // shown while value is ''
//     invalid={!!error}        // red border, like .input in a .field.has-error
//   />
//
// Keyboard: Enter / Space / ArrowDown opens; arrows move; Enter picks;
// Escape or Tab closes. Clicking outside closes. Works with screen readers
// (button + listbox + option roles, aria-activedescendant).
// -----------------------------------------------------------------------------
import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import './Select.css';

export default function Select({
  value,
  onChange,
  options,
  label,
  showLabel = false,
  placeholder = 'Select',
  invalid = false,
  className = '',
  name,
  id,
}) {
  const autoId = useId();
  const baseId = id || `sel${autoId.replace(/:/g, '')}`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // highlighted option while open
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);

  const current = options.find((o) => o.value === value);

  // Close when clicking / tapping anywhere outside.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // When opening, highlight the selected option and keep it in view.
  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    setActive(i);
    listRef.current?.focus();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const pick = (opt) => {
    onChange(opt.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onButtonKey = (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      setOpen(true);
    }
  };

  const onListKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(options[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={rootRef} className={`xsel${open ? ' is-open' : ''}${invalid ? ' is-invalid' : ''} ${className}`}>
      {showLabel && label && <span className="xsel__label" id={`${baseId}-label`}>{label}</span>}
      {/* Hidden input so the value is still sent if the select sits in a plain <form>. */}
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <button
        ref={btnRef}
        id={baseId}
        type="button"
        className="xsel__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={showLabel ? undefined : label}
        aria-labelledby={showLabel ? `${baseId}-label ${baseId}` : undefined}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onButtonKey}
      >
        <span className={current ? 'xsel__value' : 'xsel__value is-placeholder'}>{current ? current.label : placeholder}</span>
        <svg className="xsel__chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            ref={listRef}
            className="xsel__list"
            role="listbox"
            tabIndex={-1}
            aria-labelledby={baseId}
            aria-activedescendant={`${baseId}-o${active}`}
            onKeyDown={onListKey}
            data-lenis-prevent
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            {options.map((o, i) => {
              const selected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${baseId}-o${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={selected}
                  className={`xsel__opt${selected ? ' is-selected' : ''}${i === active ? ' is-active' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                >
                  <span>{o.label}</span>
                  {selected && (
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
