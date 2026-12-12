// admin/components/form.jsx
// -----------------------------------------------------------------------------
// Schema-driven form fields, so the many content sections (banners, coupons,
// menus, blog, settings ...) are described as data instead of hand-written
// JSX. A field is a plain object:
//
//   { key: 'title', label: 'Title', type: 'text', span: 2, hint: '...', required: true }
//
// Types: text | email | url | number | password | textarea | code | select |
//        toggle | date | datetime | color | image | video | rich | tags |
//        rows (repeater, with `fields`) | heading (a sub-title inside the form)
//
//   <FormGrid fields={FIELDS} value={obj} onChange={setObj} errors={errs} />
//
// Also here: <Upload> (images / icons / videos via /api/admin/uploads),
// <RichText> (small WYSIWYG editor that stores clean HTML; the server runs it
// through sanitize-html again) and <SeoPanel> (Google preview + live score
// from src/lib/seo.js, the same rules the SEO Engine dashboard uses).
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Button, Field, Toggle, useToast } from './ui.jsx';
import { adminApi } from '../lib/adminApi.js';
import { scoreSeo, scoreBand, SCHEMA_TYPES, CHANGE_FREQS, TITLE_RANGE, DESC_RANGE } from '../../lib/seo.js';

/* Date helpers: <input type="date|datetime-local"> wants local strings. */
const pad = (n) => String(n).padStart(2, '0');
export const toDateInput = (d) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x) ? '' : `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const toDateTimeInput = (d) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x) ? '' : `${toDateInput(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };

/* ---------- Upload (image / icon / video) ---------- */
export function Upload({ value, onChange, kind = 'image', disabled }) {
  const toast = useToast();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const accept = kind === 'video' ? 'video/mp4,video/webm' : kind === 'icon' ? 'image/png,image/svg+xml,image/x-icon,image/webp' : 'image/jpeg,image/png,image/webp,image/avif,image/svg+xml';
  const pick = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      const { url } = await adminApi(`/uploads?kind=${kind}`, { method: 'POST', body: fd });
      onChange(url);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };
  return (
    <div className={`a-upload a-upload--${kind}`}>
      <div className="a-upload__preview">
        {value ? (kind === 'video' ? <video src={value} muted controls /> : <img src={value} alt="" />) : <Icon name={kind === 'video' ? 'video' : 'image'} size={22} />}
      </div>
      <div className="a-upload__side">
        <input className="a-input" value={value || ''} disabled={disabled} placeholder={kind === 'video' ? '/uploads/videos/… or https://' : '/uploads/images/… or https://'} onChange={(e) => onChange(e.target.value)} />
        <div className="a-row">
          <Button size="sm" icon="upload" loading={busy} disabled={disabled} onClick={() => ref.current?.click()}>{value ? 'Replace' : 'Upload'}</Button>
          {value && !disabled && <button type="button" className="a-link" onClick={() => onChange('')}>Remove</button>}
          <small>{kind === 'video' ? 'MP4 / WebM, up to 50 MB' : kind === 'icon' ? 'PNG, SVG or ICO, up to 1 MB' : 'JPG, PNG, WebP, up to 4 MB'}</small>
        </div>
      </div>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/* ---------- Rich text ----------
   contentEditable + the browser's built-in editing commands. Kept small on
   purpose: headings, bold, italic, lists, links, quote, image by URL, and an
   "HTML" view for anything else. */
export function RichText({ value, onChange, minHeight = 260, disabled }) {
  const ref = useRef(null);
  const [html, setHtml] = useState(false);
  // Only write into the editor when the value changes from outside (load / reset).
  useEffect(() => {
    if (ref.current && !html && ref.current.innerHTML !== (value || '')) ref.current.innerHTML = value || '';
  }, [value, html]);
  const run = (cmd, arg) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    onChange(ref.current.innerHTML);
  };
  const link = () => { const url = window.prompt('Link address (https://… or /page)'); if (url) run('createLink', url); };
  const image = () => { const url = window.prompt('Image address (/uploads/… or https://…)'); if (url) run('insertImage', url); };
  const tools = [
    ['h2', 'Heading', () => run('formatBlock', 'H2')], ['h3', 'Sub-heading', () => run('formatBlock', 'H3')],
    ['bold', 'Bold', () => run('bold')], ['italic', 'Italic', () => run('italic')],
    ['list', 'Bullet list', () => run('insertUnorderedList')], ['olist', 'Numbered list', () => run('insertOrderedList')],
    ['quote', 'Quote', () => run('formatBlock', 'BLOCKQUOTE')], ['link', 'Link', link], ['image', 'Image', image],
    ['clear', 'Clear formatting', () => { run('removeFormat'); run('formatBlock', 'P'); }],
  ];
  return (
    <div className={`a-rte${disabled ? ' is-disabled' : ''}`}>
      <div className="a-rte__bar" role="toolbar" aria-label="Formatting">
        {!html && tools.map(([icon, label, fn]) => (
          <button key={label} type="button" title={label} aria-label={label} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={fn}><Icon name={icon === 'h3' ? 'h2' : icon} size={15} />{icon === 'h3' && <sub>3</sub>}</button>
        ))}
        <button type="button" className={`a-rte__mode${html ? ' is-on' : ''}`} onClick={() => setHtml((h) => !h)}><Icon name="code" size={15} /> HTML</button>
      </div>
      {html
        ? <textarea className="a-input a-rte__src" style={{ minHeight }} value={value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
        : <div ref={ref} className="a-rte__area a-prose" style={{ minHeight }} contentEditable={!disabled} suppressContentEditableWarning onInput={(e) => onChange(e.currentTarget.innerHTML)} />}
    </div>
  );
}

/* ---------- Tags (comma separated or array) ---------- */
export function TagsInput({ value, onChange, placeholder = 'Type and press Enter', disabled }) {
  const arr = Array.isArray(value) ? value : String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  const asString = !Array.isArray(value);
  const [draft, setDraft] = useState('');
  const set = (next) => onChange(asString ? next.join(', ') : next);
  const add = () => { const t = draft.trim().replace(/,$/, ''); if (t && !arr.includes(t)) set([...arr, t]); setDraft(''); };
  return (
    <div className="a-tags">
      {arr.map((t) => <span key={t} className="a-tag">{t}{!disabled && <button type="button" aria-label={`Remove ${t}`} onClick={() => set(arr.filter((x) => x !== t))}><Icon name="close" size={12} /></button>}</span>)}
      <input value={draft} disabled={disabled} placeholder={arr.length ? '' : placeholder} onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } else if (e.key === 'Backspace' && !draft && arr.length) set(arr.slice(0, -1)); }}
        onBlur={add} />
    </div>
  );
}

/* ---------- Repeater rows (specs, FAQs, attribute values ...) ---------- */
export function Rows({ value = [], onChange, fields, addLabel = 'Add row', disabled, max = 100 }) {
  const rows = Array.isArray(value) ? value : [];
  const blank = Object.fromEntries(fields.map((f) => [f.key, f.type === 'toggle' ? false : f.type === 'number' ? 0 : '']));
  const set = (i, patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i, d) => { const n = [...rows]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
  return (
    <div className="a-rows">
      {rows.map((r, i) => (
        <div key={i} className="a-rows__row" style={{ '--cols': fields.length }}>
          {fields.map((f) => (
            <div key={f.key} className="a-rows__cell">
              {i === 0 && <span className="a-rows__label">{f.label}</span>}
              <Input f={f} value={r[f.key]} onChange={(v) => set(i, { [f.key]: v })} disabled={disabled} />
            </div>
          ))}
          {!disabled && (
            <div className="a-rows__tools">
              <button type="button" className="a-iconbtn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><Icon name="chevronDown" size={15} style={{ transform: 'rotate(180deg)' }} /></button>
              <button type="button" className="a-iconbtn" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><Icon name="chevronDown" size={15} /></button>
              <button type="button" className="a-iconbtn a-iconbtn--bad" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remove row"><Icon name="trash" size={15} /></button>
            </div>
          )}
        </div>
      ))}
      {!disabled && rows.length < max && <Button size="sm" icon="plus" onClick={() => onChange([...rows, { ...blank }])}>{addLabel}</Button>}
    </div>
  );
}

/* ---------- One input by type ---------- */
export function Input({ f, value, onChange, disabled }) {
  const common = { className: 'a-input', disabled: disabled || f.disabled, placeholder: f.placeholder, id: f.id };
  switch (f.type) {
    case 'textarea': return <textarea {...common} rows={f.rows || 3} value={value ?? ''} maxLength={f.max} onChange={(e) => onChange(e.target.value)} />;
    case 'code': return <textarea {...common} className="a-input a-input--code" rows={f.rows || 6} value={value ?? ''} spellCheck={false} onChange={(e) => onChange(e.target.value)} />;
    case 'select': return (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(f.numeric ? Number(e.target.value) : e.target.value)}>
        {(f.options || []).map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
      </select>
    );
    case 'toggle': return <Toggle checked={!!value} onChange={onChange} label={f.toggleLabel} disabled={disabled || f.disabled} />;
    case 'number': return <input {...common} type="number" min={f.min ?? 0} max={f.max} step={f.step ?? 'any'} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'date': return <input {...common} type="date" value={toDateInput(value)} onChange={(e) => onChange(e.target.value || null)} />;
    case 'datetime': return <input {...common} type="datetime-local" value={toDateTimeInput(value)} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    case 'color': return (
      <div className="a-color">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#1f3d2c'} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={`${f.label} picker`} />
        <input {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="#1f3d2c" />
      </div>
    );
    case 'image': case 'icon': case 'video': return <Upload value={value} onChange={onChange} kind={f.type} disabled={disabled} />;
    case 'rich': return <RichText value={value} onChange={onChange} minHeight={f.minHeight} disabled={disabled} />;
    case 'tags': return <TagsInput value={value} onChange={onChange} placeholder={f.placeholder} disabled={disabled} />;
    case 'rows': return <Rows value={value} onChange={onChange} fields={f.fields} addLabel={f.addLabel} disabled={disabled} />;
    default: return <input {...common} type={f.type || 'text'} value={value ?? ''} maxLength={f.max} autoComplete={f.type === 'password' ? 'new-password' : 'off'} onChange={(e) => onChange(e.target.value)} />;
  }
}

/* ---------- A grid of fields ---------- */
export function FormGrid({ fields, value, onChange, errors = {}, disabled, cols = 2 }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="a-fgrid" style={{ '--cols': cols }}>
      {fields.filter((f) => !f.show || f.show(value)).map((f) => {
        if (f.type === 'heading') return <div key={f.label} className="a-fgrid__head"><h4>{f.label}</h4>{f.hint && <p>{f.hint}</p>}</div>;
        const span = f.span === 'full' || ['rich', 'rows', 'code', 'image', 'video'].includes(f.type) ? cols : f.span || 1;
        const hint = f.count && typeof value?.[f.key] === 'string' ? `${value[f.key].length}${f.max ? ` / ${f.max}` : ''} characters${f.hint ? ` · ${f.hint}` : ''}` : f.hint;
        return (
          <Field key={f.key} label={f.label && <>{f.label}{f.required && <i className="a-req"> *</i>}</>} error={errors[f.key]} hint={hint} className={`a-span-${span}${f.type === 'toggle' ? ' a-field--toggle' : ''}`}>
            <Input f={f} value={value?.[f.key]} onChange={(v) => set(f.key, v)} disabled={disabled} />
          </Field>
        );
      })}
    </div>
  );
}

/* ---------- SEO panel ----------
   Google-style preview, a live 0-100 score with the checks, and every field
   of the shared SEO block (lib/seo.js). `fallback` = what the store shows
   when a field is empty (e.g. the product name and description). */
export function SeoPanel({ value = {}, onChange, fallback = {}, path = '/', disabled }) {
  const [more, setMore] = useState(false);
  const seo = value || {};
  const r = scoreSeo(seo, fallback);
  const band = scoreBand(r.score);
  const set = (k, v) => onChange({ ...seo, [k]: v });
  const host = typeof window !== 'undefined' ? window.location.host : 'prakritik.in';
  const fld = (k, label, type = 'text', extra = {}) => (
    <Field label={label} hint={extra.hint}>
      <Input f={{ key: k, type, ...extra }} value={seo[k]} onChange={(v) => set(k, v)} disabled={disabled} />
    </Field>
  );
  return (
    <div className="a-seo">
      <div className="a-seo__top">
        <div className="a-serp">
          <small>{host}{path}</small>
          <b>{r.title || 'Page title shows here'}</b>
          <p>{r.description || 'The meta description shows here. Write one or two plain sentences that make someone want to click.'}</p>
        </div>
        <div className={`a-score a-score--${band}`}>
          <span className="a-score__ring" style={{ '--p': r.score }}><b>{r.score}</b></span>
          <ul>
            {r.checks.map((c) => <li key={c.label} className={c.ok ? 'is-ok' : 'is-bad'}><Icon name={c.ok ? 'check' : 'alert'} size={13} />{c.label}</li>)}
          </ul>
        </div>
      </div>
      <div className="a-fgrid" style={{ '--cols': 2 }}>
        <Field label="SEO title" className="a-span-2" hint={`${(seo.title || '').length} characters, ideal ${TITLE_RANGE.join('–')}. Empty = ${fallback.title ? `"${fallback.title.slice(0, 40)}…"` : 'automatic'}`}>
          <input className="a-input" value={seo.title || ''} maxLength={120} disabled={disabled} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="Meta description" className="a-span-2" hint={`${(seo.description || '').length} characters, ideal ${DESC_RANGE.join('–')}`}>
          <textarea className="a-input" rows={3} value={seo.description || ''} maxLength={320} disabled={disabled} onChange={(e) => set('description', e.target.value)} />
        </Field>
        {fld('focusKeyword', 'Focus keyword', 'text', { placeholder: 'e.g. handwoven jute bag' })}
        {fld('secondaryKeywords', 'Secondary keywords', 'text', { placeholder: 'comma separated' })}
        <Field label="Search engines"><Toggle checked={seo.index !== false} onChange={(v) => set('index', v)} label="Index this page" disabled={disabled} /></Field>
        <Field label="Links"><Toggle checked={seo.follow !== false} onChange={(v) => set('follow', v)} label="Follow links" disabled={disabled} /></Field>
      </div>
      <button type="button" className="a-link a-seo__more" onClick={() => setMore((m) => !m)}><Icon name="chevronDown" size={14} style={{ transform: more ? 'rotate(180deg)' : '' }} />{more ? 'Hide' : 'Show'} social, schema and sitemap fields</button>
      {more && (
        <div className="a-fgrid" style={{ '--cols': 2 }}>
          {fld('canonical', 'Canonical URL', 'url', { placeholder: 'Empty = this page’s own address' })}
          {fld('metaKeywords', 'Meta keywords', 'text', { placeholder: 'comma separated' })}
          {fld('ogTitle', 'Open Graph title')}
          {fld('twitterTitle', 'Twitter / X title')}
          {fld('ogDescription', 'Open Graph description', 'textarea', { rows: 2 })}
          {fld('twitterDescription', 'Twitter / X description', 'textarea', { rows: 2 })}
          <Field label="Social share image" className="a-span-2"><Upload value={seo.ogImage} onChange={(v) => set('ogImage', v)} disabled={disabled} /></Field>
          {fld('schemaType', 'Schema type', 'select', { options: [['', 'Automatic'], ...SCHEMA_TYPES.map((s) => [s, s])] })}
          {fld('changeFreq', 'Sitemap change frequency', 'select', { options: [['', 'Automatic'], ...CHANGE_FREQS.map((s) => [s, s])] })}
          {fld('sitemapPriority', 'Sitemap priority (0.0–1.0)', 'text', { placeholder: 'Empty = default from SEO settings' })}
          <div />
          <Field label="Custom JSON-LD" className="a-span-2" hint="Pasted as-is inside <script type=application/ld+json>. Must be valid JSON.">
            <textarea className="a-input a-input--code" rows={5} value={seo.customSchema || ''} disabled={disabled} onChange={(e) => set('customSchema', e.target.value)} spellCheck={false} />
          </Field>
        </div>
      )}
    </div>
  );
}
