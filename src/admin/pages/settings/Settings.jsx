// admin/pages/Settings.jsx
// -----------------------------------------------------------------------------
// Every "Settings & Access" and "Storefront" settings screen, one route each
// (same split as the demo panel):
//
//   /admin/settings/general      store name, URL, WhatsApp, low-stock default
//   /admin/settings/currency     currency code + symbol
//   /admin/settings/tax          GST on/off, inclusive/exclusive, slab, GSTIN, invoice address
//   /admin/settings/payments     COD, Razorpay, Stripe, PhonePe (+ their keys, webhook URL, test)
//   /admin/settings/shipping     standard / express delivery, COD fee & limit, parcel,
//                                Shiprocket + Delhivery (keys, webhooks, tests)
//   /admin/settings/credentials  SMTP mail, Google OAuth / PageSpeed keys, your admin login
//   /admin/branding              logos, favicon, home promo block
//   /admin/header-footer         announcement bar, footer texts and call to action
//   /admin/social-contact        phone, email, address, social links
//   /admin/seo/settings          global SEO, robots, schema, tracking code
//   /admin/google-reviews        Google Places reviews widget
//
// Each card saves ONE settings group by AJAX (PATCH /settings/group/:group).
// API keys use PUT /settings/secrets: they are stored encrypted, only the
// last 4 characters ever come back, and a key in server/.env still works.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../lib/adminApi.js';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import Icon from '../../components/Icon.jsx';
import { Badge, Button, Card, ErrorNote, Field, PageHead, Skeleton, useToast } from '../../components/ui.jsx';
import { FormGrid } from '../../components/form.jsx';
import { dateTime } from '../../lib/format.js';

/* Read-only "copy me" box (webhook URLs). */
export function CopyBox({ value }) {
  const toast = useToast();
  return (
    <div className="a-copy">
      <code>{value}</code>
      <button type="button" className="a-iconbtn" onClick={() => navigator.clipboard?.writeText(value).then(() => toast('Copied'))} aria-label="Copy"><Icon name="copy" /></button>
    </div>
  );
}
const Check = ({ ok, children, warn }) => (
  <li className={ok ? 'is-ok' : warn ? 'is-warn' : 'is-bad'}><Icon name={ok ? 'check' : 'alert'} size={15} /> <span>{children}</span></li>
);

/* Which permission edits which group (mirrors GROUP_PERMS on the server). */
const EDIT = { general: 'settings.update', contact: 'content.manage', tax: 'settings.update', currency: 'settings.update', payments: 'settings.update', shipping: 'settings.update', inventory: 'settings.update', headerFooter: 'content.manage', branding: 'content.manage', smtp: 'credentials.manage', google: 'credentials.manage', googleReviews: 'google_reviews.manage', seo: 'seo.manage' };

/* ---------- One settings group as a card ---------- */
export function GroupCard({ ctx, group, title, sub, fields, keys, cols = 2, children, after }) {
  const { can } = useAdminAuth();
  const toast = useToast();
  const src = ctx.data.settings[group];
  const pick = (o) => (keys ? Object.fromEntries(keys.map((k) => [k, o?.[k]])) : { ...o });
  const [f, setF] = useState(() => pick(src));
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(pick(src)), [src]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!src) return null;
  const ro = !can(EDIT[group]);
  const dirty = JSON.stringify(f) !== JSON.stringify(pick(src));
  const save = async () => {
    setBusy(true); setErrs({});
    try {
      const d = await adminApi(`/settings/group/${group}`, { method: 'PATCH', body: f });
      ctx.setData((x) => ({ ...x, settings: { ...x.settings, [group]: d.value }, integrations: d.integrations }));
      toast(`${title} saved`);
      after?.();
    } catch (e) { setErrs(e.details || {}); toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Card title={title} sub={sub} action={dirty && <Badge tone="warn">Unsaved</Badge>}>
      {children}
      <FormGrid fields={fields} value={f} onChange={setF} errors={errs} disabled={ro} cols={cols} />
      {!ro && <div className="a-card__btns a-card__btns--end"><Button onClick={() => setF(pick(src))} disabled={!dirty}>Reset</Button><Button tone="primary" loading={busy} disabled={!dirty} onClick={save}>Save</Button></div>}
    </Card>
  );
}

/* ---------- API keys of one provider ---------- */
export function SecretsCard({ ctx, groups, title, sub, children }) {
  const { can } = useAdminAuth();
  const toast = useToast();
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  if (!ctx.data.secrets) return null; // needs credentials.view
  const list = Object.entries(ctx.data.secrets).filter(([, s]) => groups.includes(s.group));
  const may = can('credentials.manage');
  const send = async (patch) => {
    setBusy(true);
    try {
      const d = await adminApi('/settings/secrets', { method: 'PUT', body: patch });
      ctx.setData((x) => ({ ...x, secrets: d.secrets, integrations: d.integrations }));
      setDraft({});
      toast('Keys saved');
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const changed = Object.fromEntries(Object.entries(draft).filter(([, v]) => v.trim()));
  return (
    <Card title={title} sub={sub || 'Stored encrypted. Only the last 4 characters are ever shown again.'}>
      {children}
      <div className="a-secrets">
        {list.map(([k, s]) => (
          <div key={k} className="a-secret">
            <div className="a-secret__head">
              <b>{s.label}</b>
              {s.set ? <Badge tone="ok">{s.source === 'env' ? 'From server .env' : 'Saved'}{s.hint ? ` · ••••${s.hint}` : ''}</Badge> : <Badge tone="muted">Not set</Badge>}
            </div>
            {may && (
              <div className="a-row">
                <input className="a-input a-grow a-mono" type="password" autoComplete="new-password" value={draft[k] || ''} placeholder={s.set ? 'Paste a new value to replace' : 'Paste the value'} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} />
                {s.source === 'panel' && <Button size="sm" tone="danger-ghost" onClick={() => send({ [k]: '' })}>Clear</Button>}
              </div>
            )}
            {s.updatedAt && <small>Changed {dateTime(s.updatedAt)}</small>}
          </div>
        ))}
      </div>
      {!may && <p className="a-muted a-small">Only roles with “Credentials: manage” can change keys.</p>}
      {may && <div className="a-card__btns a-card__btns--end"><Button tone="primary" loading={busy} disabled={!Object.keys(changed).length} onClick={() => send(changed)}>Save keys</Button></div>}
    </Card>
  );
}

/* Connection test button. */
function TestButton({ which, label = 'Test connection', body }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const run = async () => {
    setBusy(true); setMsg(null);
    try { const d = await adminApi(`/settings/test/${which}`, { method: 'POST', body: body || {} }); setMsg({ ok: true, text: d.message }); toast(d.message); }
    catch (e) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };
  return (
    <div className="a-test">
      <Button icon="refresh" loading={busy} onClick={run}>{label}</Button>
      {msg && <p className={msg.ok ? 'a-text-ok' : 'a-text-bad'}><Icon name={msg.ok ? 'check' : 'alert'} size={14} /> {msg.text}</p>}
    </div>
  );
}

/* Loads /settings once and gives every card the same data. */
function useSettingsCtx() {
  const { data, error, reload, setData } = useApi('/settings');
  return { data, error, reload, setData };
}
function Frame({ title, sub, children }) {
  const ctx = useSettingsCtx();
  return (
    <>
      <PageHead title={title} sub={sub} />
      {ctx.error ? <ErrorNote onRetry={ctx.reload}>{ctx.error}</ErrorNote> : !ctx.data ? <Skeleton h={360} r={20} /> : <div className="a-settings">{children(ctx)}</div>}
    </>
  );
}

const GST_SLABS = [0, 3, 5, 12, 18, 28, 40].map((n) => [n, `${n}%`]);

/* ======================= Settings & Access ======================= */
export function GeneralSettings() {
  return (
    <Frame title="General" sub="The store’s name and where alerts go.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="general" title="Store" fields={[
            { key: 'siteName', label: 'Store name', required: true },
            { key: 'tagline', label: 'Tagline' },
            { key: 'siteUrl', label: 'Public website address', type: 'url', placeholder: 'https://prakritik.in', hint: 'Used for the sitemap, canonical links and the health scan.' },
            { key: 'adminEmail', label: 'Admin alert email', type: 'email' },
            { key: 'whatsapp', label: 'WhatsApp number', placeholder: '+919876543210', hint: 'For the floating WhatsApp button.' },
          ]} />
          <GroupCard ctx={ctx} group="inventory" title="Inventory" fields={[{ key: 'lowStockDefault', label: 'Default low-stock alert level', type: 'number', hint: 'New products warn when stock falls to this number.' }]} />
        </>
      )}
    </Frame>
  );
}

export function CurrencySettings() {
  return (
    <Frame title="Currency" sub="Prices are stored in rupees; this sets how they are labelled.">
      {(ctx) => <GroupCard ctx={ctx} group="currency" title="Currency" fields={[{ key: 'code', label: 'ISO code', placeholder: 'INR' }, { key: 'symbol', label: 'Symbol', placeholder: '₹' }]} />}
    </Frame>
  );
}

export function TaxSettings() {
  return (
    <Frame title="GST & taxes" sub="How GST is added to prices and printed on invoices.">
      {(ctx) => (
        <GroupCard ctx={ctx} group="tax" title="GST" fields={[
          { key: 'enabled', label: 'GST', type: 'toggle', toggleLabel: 'Charge GST' },
          { key: 'mode', label: 'Prices are', type: 'select', options: [['inclusive', 'Inclusive of GST (MRP style)'], ['exclusive', 'Exclusive (GST added at checkout)']] },
          { key: 'defaultRate', label: 'Default slab', type: 'select', numeric: true, options: GST_SLABS, hint: 'Used when a product has no slab of its own.' },
          { key: 'label', label: 'Tax label', placeholder: 'GST' },
          { key: 'gstin', label: 'GSTIN', placeholder: '07ABCDE1234F1Z5', hint: '15 characters, printed on invoices.' },
          { key: 'state', label: 'Dispatch state', placeholder: 'Delhi', hint: 'Same-state orders show CGST + SGST, others IGST.' },
          { key: 'invoiceAddress', label: 'Registered address (invoices)', type: 'textarea', span: 'full' },
        ]} />
      )}
    </Frame>
  );
}

export function PaymentSettings() {
  return (
    <Frame title="Payment methods" sub="What customers can pay with at checkout.">
      {(ctx) => {
        const I = ctx.data.integrations;
        return (
          <>
            <GroupCard ctx={ctx} group="payments" title="Checkout options" fields={[
              { key: 'codEnabled', label: 'Cash on Delivery', type: 'toggle', toggleLabel: 'Offer COD' },
              { key: 'razorpayEnabled', label: 'Razorpay', type: 'toggle', toggleLabel: 'UPI, cards, net banking, wallets' },
              { key: 'stripeEnabled', label: 'Stripe', type: 'toggle', toggleLabel: 'Save keys now, switch on later', hint: 'Checkout uses Razorpay + COD today.' },
              { key: 'phonepeEnabled', label: 'PhonePe', type: 'toggle', toggleLabel: 'Save keys now, switch on later' },
            ]} />
            <div className="a-grid a-grid--2">
              <SecretsCard ctx={ctx} groups={['razorpay']} title={<span className="a-flex">Razorpay {I.razorpay.configured ? <Badge tone={I.razorpay.testMode ? 'warn' : 'ok'}>{I.razorpay.testMode ? 'Test mode' : 'Live'}</Badge> : <Badge tone="bad">Not set up</Badge>}</span>}>
                <p className="a-field__label">Webhook URL (Razorpay Dashboard › Webhooks: payment.captured, payment.failed, refund.processed)</p>
                <CopyBox value={I.razorpay.webhookUrl} />
                <p className="a-muted a-small a-mb">Use <b>rzp_test_</b> keys while testing: no real money moves.</p>
                <TestButton which="razorpay" />
              </SecretsCard>
              <div className="a-stack">
                <SecretsCard ctx={ctx} groups={['stripe']} title="Stripe" />
                <SecretsCard ctx={ctx} groups={['phonepe']} title="PhonePe" />
              </div>
            </div>
          </>
        );
      }}
    </Frame>
  );
}

export function ShippingSettings() {
  return (
    <Frame title="Shipping methods & API" sub="Delivery options and charges, the default parcel and the courier connections.">
      {(ctx) => {
        const I = ctx.data.integrations;
        const s = ctx.data.settings.shipping;
        return (
          <>
            <GroupCard ctx={ctx} group="shipping" title="Delivery options" sub="Shown at checkout. Free shipping applies to Standard only." keys={['standardEnabled', 'standardLabel', 'standardFee', 'freeAbove', 'standardEta', 'expressEnabled', 'expressLabel', 'expressFee', 'expressEta', 'codFee', 'codMax']} fields={[
              { type: 'heading', label: 'Standard' },
              { key: 'standardEnabled', label: 'Standard delivery', type: 'toggle', toggleLabel: 'On' }, { key: 'standardLabel', label: 'Label' },
              { key: 'standardFee', label: 'Fee (₹)', type: 'number' }, { key: 'freeAbove', label: 'Free above (₹)', type: 'number', hint: '0 = never free' },
              { key: 'standardEta', label: 'Delivery time', span: 'full' },
              { type: 'heading', label: 'Express' },
              { key: 'expressEnabled', label: 'Express delivery', type: 'toggle', toggleLabel: 'On' }, { key: 'expressLabel', label: 'Label' },
              { key: 'expressFee', label: 'Fee (₹)', type: 'number' }, { key: 'expressEta', label: 'Delivery time' },
              { type: 'heading', label: 'Cash on Delivery' },
              { key: 'codFee', label: 'COD fee (₹)', type: 'number', hint: 'Added to COD orders.' }, { key: 'codMax', label: 'COD limit (₹)', type: 'number', hint: '0 = no limit' },
            ]} />
            <GroupCard ctx={ctx} group="shipping" title="Pickup & default parcel" sub="Pre-filled when you create a shipment." keys={['pickupPincode', 'packageWeight', 'packageLength', 'packageBreadth', 'packageHeight']} cols={3} fields={[
              { key: 'pickupPincode', label: 'Pickup PIN code' },
              { key: 'packageWeight', label: 'Weight (kg)', type: 'number', step: 0.05 },
              { key: 'packageLength', label: 'Length (cm)', type: 'number' },
              { key: 'packageBreadth', label: 'Breadth (cm)', type: 'number' },
              { key: 'packageHeight', label: 'Height (cm)', type: 'number' },
            ]}>
              <p className="a-muted a-small a-mb">Couriers charge on the higher of actual and volume weight (L × B × H ÷ 5000). Now: <b>{((s.packageLength * s.packageBreadth * s.packageHeight) / 5000).toFixed(2)} kg</b>.</p>
            </GroupCard>
            <div className="a-grid a-grid--2">
              <div className="a-stack">
                <GroupCard ctx={ctx} group="shipping" title={<span className="a-flex">Shiprocket {I.shiprocket.live ? <Badge tone="ok">Live</Badge> : <Badge tone="warn">Mock mode</Badge>}</span>} keys={['shiprocketEnabled', 'pickupLocation']} cols={1} fields={[
                  { key: 'shiprocketEnabled', label: 'Use Shiprocket', type: 'toggle', toggleLabel: 'On (off = mock mode)' },
                  { key: 'pickupLocation', label: 'Pickup location name', hint: 'Must match Shiprocket › Settings › Pickup Addresses.' },
                ]}>
                  <p className="a-field__label">Tracking webhook URL (Shiprocket › Settings › API › Webhooks)</p>
                  <CopyBox value={I.shiprocket.webhookUrl} />
                  <TestButton which="shiprocket" />
                </GroupCard>
                <SecretsCard ctx={ctx} groups={['shiprocket']} title="Shiprocket API user" sub="Shiprocket › Settings › API › Create an API user. Stored encrypted." />
              </div>
              <div className="a-stack">
                <GroupCard ctx={ctx} group="shipping" title="Delhivery" keys={['delhiveryEnabled', 'delhiveryEnv', 'delhiveryWarehouse']} cols={1} fields={[
                  { key: 'delhiveryEnabled', label: 'Use Delhivery', type: 'toggle', toggleLabel: 'On' },
                  { key: 'delhiveryEnv', label: 'Environment', type: 'select', options: [['staging', 'Staging (test)'], ['production', 'Production']] },
                  { key: 'delhiveryWarehouse', label: 'Warehouse / pickup name' },
                ]}>
                  <p className="a-field__label">Webhook URL</p>
                  <CopyBox value={I.delhivery.webhookUrl} />
                  <TestButton which="delhivery" />
                </GroupCard>
                <SecretsCard ctx={ctx} groups={['delhivery']} title="Delhivery API token" />
              </div>
            </div>
          </>
        );
      }}
    </Frame>
  );
}

/* Your own admin login (name / email / password). */
function AdminLoginCard() {
  const { staff, refresh } = useAdminAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: staff?.name || '', email: staff?.email || '', current: '' });
  const [pw, setPw] = useState({ current: '', next: '', again: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState('');
  const saveProfile = async () => {
    setBusy('p'); setErrs({});
    try { await adminApi('/auth/profile', { method: 'POST', body: f }); toast('Login details saved'); setF((x) => ({ ...x, current: '' })); refresh?.(); } catch (e) { setErrs(e.details || { current: e.message }); } finally { setBusy(''); }
  };
  const savePw = async () => {
    if (pw.next !== pw.again) return setErrs({ again: 'The two new passwords are different.' });
    setBusy('w'); setErrs({});
    try { await adminApi('/auth/password', { method: 'POST', body: { current: pw.current, next: pw.next } }); toast('Password changed'); setPw({ current: '', next: '', again: '' }); } catch (e) { setErrs(e.details || { pwcurrent: e.message }); } finally { setBusy(''); }
    return null;
  };
  return (
    <Card title="Your admin login" sub="Change the name, email and password you sign in with.">
      <div className="a-grid a-grid--2">
        <div className="a-form">
          <Field label="Name" error={errs.name}><input className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email" error={errs.email}><input className="a-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Current password (to confirm)" error={errs.current}><input className="a-input" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
          <div className="a-form__actions"><Button tone="primary" loading={busy === 'p'} disabled={!f.current} onClick={saveProfile}>Save login details</Button></div>
        </div>
        <div className="a-form">
          <Field label="Current password" error={errs.pwcurrent}><input className="a-input" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password (8+ characters)" error={errs.next}><input className="a-input" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="New password again" error={errs.again}><input className="a-input" type="password" autoComplete="new-password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></Field>
          <div className="a-form__actions"><Button tone="primary" loading={busy === 'w'} disabled={!pw.current || !pw.next} onClick={savePw}>Change password</Button></div>
        </div>
      </div>
    </Card>
  );
}

export function CredentialSettings() {
  const { staff } = useAdminAuth();
  const [to, setTo] = useState(staff?.email || '');
  return (
    <Frame title="Credentials & SMTP" sub="Outgoing email, Google keys and your own admin login.">
      {(ctx) => {
        const I = ctx.data.integrations;
        return (
          <>
            {ctx.data.settings.smtp && (
              <div className="a-grid a-grid--2">
                <GroupCard ctx={ctx} group="smtp" title="Email (SMTP)" sub="Order confirmations and admin alerts." fields={[
                  { key: 'driver', label: 'Mail driver', type: 'select', options: [['log', 'Log only (no emails sent)'], ['smtp', 'SMTP']] },
                  { key: 'host', label: 'SMTP host', placeholder: 'smtp.gmail.com', show: (v) => v.driver === 'smtp' },
                  { key: 'port', label: 'Port', type: 'number', show: (v) => v.driver === 'smtp' },
                  { key: 'encryption', label: 'Encryption', type: 'select', options: [['tls', 'TLS / STARTTLS (587)'], ['ssl', 'SSL (465)'], ['none', 'None']], show: (v) => v.driver === 'smtp' },
                  { key: 'user', label: 'Username', show: (v) => v.driver === 'smtp' },
                  { key: 'fromEmail', label: 'From email', type: 'email' },
                  { key: 'fromName', label: 'From name' },
                  { key: 'adminAlertEmail', label: 'Admin alerts to', type: 'email' },
                  { key: 'orderAlerts', label: 'New order alert', type: 'toggle', toggleLabel: 'Email the admin' },
                  { key: 'customerConfirmations', label: 'Customer emails', type: 'toggle', toggleLabel: 'Send order confirmations' },
                ]} />
                <SecretsCard ctx={ctx} groups={['smtp']} title="SMTP password" sub="For Gmail use an App Password (Google account › Security › App passwords).">
                  <Field label="Send a test email to" className="a-mb"><input className="a-input" type="email" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
                  <TestButton which="smtp" label="Send test email" body={{ to }} />
                </SecretsCard>
              </div>
            )}
            {ctx.data.settings.google && (
              <div className="a-grid a-grid--2">
                <GroupCard ctx={ctx} group="google" title="Google" fields={[
                  { key: 'clientId', label: 'OAuth client ID (Google sign-in)', span: 'full', hint: I.google.clientIdFromEnv ? 'Empty: using GOOGLE_CLIENT_ID from server .env.' : 'From Google Cloud › APIs › Credentials.' },
                  { key: 'pagespeedTarget', label: 'PageSpeed audit URL', type: 'url', span: 'full', hint: 'Empty = the public website address.' },
                ]}>
                  <p className="a-field__label">Authorised redirect / JavaScript origin</p>
                  <CopyBox value={I.google.redirectUri} />
                </GroupCard>
                <SecretsCard ctx={ctx} groups={['google']} title="Google keys" />
              </div>
            )}
            <AdminLoginCard />
            <Card title="Admin sessions">
              <ul className="a-checks">
                <Check ok>Staff are signed out after {I.session.hours} hours without activity (ADMIN_SESSION_HOURS).</Check>
                <Check ok={I.session.ownSecret} warn>{I.session.ownSecret ? 'Own SESSION_SECRET is set.' : 'SESSION_SECRET is not set; a value derived from JWT_SECRET is used. Set your own in server/.env.'}</Check>
                <Check ok={I.session.secretsKey} warn>{I.session.secretsKey ? 'SECRETS_KEY is set: saved API keys are encrypted with it.' : 'SECRETS_KEY is not set: API keys are encrypted with the session secret. Set SECRETS_KEY in server/.env and keep it safe.'}</Check>
              </ul>
              <p className="a-field__label">Admin login page</p>
              <CopyBox value={I.adminLoginUrl} />
            </Card>
          </>
        );
      }}
    </Frame>
  );
}

/* ======================= Storefront settings ======================= */
export function BrandingSettings() {
  return (
    <Frame title="Branding & logos" sub="Logos, favicons and the promo block on the home page.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="branding" title="Logos" keys={['siteLogo', 'footerLogo', 'favicon', 'adminLogo', 'adminFavicon', 'adminTheme']} fields={[
            { key: 'siteLogo', label: 'Store logo', type: 'image' },
            { key: 'footerLogo', label: 'Footer logo', type: 'image' },
            { key: 'favicon', label: 'Store favicon', type: 'icon', span: 1 },
            { key: 'adminFavicon', label: 'Admin favicon', type: 'icon', span: 1 },
            { key: 'adminLogo', label: 'Admin panel logo', type: 'image' },
            { key: 'adminTheme', label: 'Default admin theme', type: 'select', options: [['light', 'Light'], ['dark', 'Dark']], hint: 'Each person can still switch with the moon icon.' },
          ]} />
          <GroupCard ctx={ctx} group="branding" title="Home promo block" sub="A banner strip between home sections." keys={['promoShow', 'promoLabel', 'promoTitle', 'promoDescription', 'promoButtonText', 'promoButtonLink', 'promoImage']} fields={[
            { key: 'promoShow', label: 'Show', type: 'toggle', toggleLabel: 'Show on the home page', span: 'full' },
            { key: 'promoLabel', label: 'Label', placeholder: 'Limited edition' }, { key: 'promoTitle', label: 'Title' },
            { key: 'promoDescription', label: 'Description', type: 'textarea', span: 'full' },
            { key: 'promoButtonText', label: 'Button text' }, { key: 'promoButtonLink', label: 'Button link', placeholder: '/shop' },
            { key: 'promoImage', label: 'Image', type: 'image' },
          ]} />
        </>
      )}
    </Frame>
  );
}

export function HeaderFooterSettings() {
  return (
    <Frame title="Header & footer content" sub="The announcement bar and the texts in the footer.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="headerFooter" title="Announcement bar" keys={['announcementOn', 'announcements', 'announcementCtaText', 'announcementCtaUrl']} fields={[
            { key: 'announcementOn', label: 'Show', type: 'toggle', toggleLabel: 'Show the bar above the header', span: 'full' },
            { key: 'announcements', label: 'Messages', type: 'textarea', span: 'full', hint: 'Separate messages with | (they rotate). Empty = built-in messages.' },
            { key: 'announcementCtaText', label: 'Link text' }, { key: 'announcementCtaUrl', label: 'Link', placeholder: '/shop' },
          ]} />
          <GroupCard ctx={ctx} group="headerFooter" title="Footer" keys={['footerAbout', 'footerBannerHeading', 'footerBannerSubtitle', 'footerCtaText', 'footerCtaUrl', 'copyright']} fields={[
            { key: 'footerAbout', label: 'About text', type: 'textarea', span: 'full' },
            { key: 'footerBannerHeading', label: 'Footer banner heading' }, { key: 'footerBannerSubtitle', label: 'Footer banner subtitle' },
            { key: 'footerCtaText', label: 'Button text' }, { key: 'footerCtaUrl', label: 'Button link' },
            { key: 'copyright', label: 'Copyright line', span: 'full', placeholder: '© 2026 Prakritik by Sarvpriye Foundation' },
          ]} />
        </>
      )}
    </Frame>
  );
}

export function ContactSettings() {
  return (
    <Frame title="Social & contact" sub="Shown in the footer, on the Contact page and in search results.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="contact" title="Contact" keys={['phone', 'email', 'address', 'hours']} fields={[
            { key: 'phone', label: 'Phone' }, { key: 'email', label: 'Email', type: 'email' },
            { key: 'address', label: 'Address', type: 'textarea', span: 'full' }, { key: 'hours', label: 'Opening hours', placeholder: 'Mon–Sat, 10 am – 6 pm' },
          ]} />
          <GroupCard ctx={ctx} group="contact" title="Social links" keys={['instagram', 'facebook', 'youtube', 'pinterest', 'x', 'linkedin']} fields={['instagram', 'facebook', 'youtube', 'pinterest', 'x', 'linkedin'].map((k) => ({ key: k, label: k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1), type: 'url', placeholder: 'https://' }))} />
        </>
      )}
    </Frame>
  );
}

/* ======================= SEO settings ======================= */
export function SeoSettings() {
  return (
    <Frame title="SEO settings" sub="Defaults for every page, robots rules, schema and tracking code.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="seo" title="Defaults" keys={['titleSuffix', 'defaultDescription', 'defaultOgImage', 'defaultIndex', 'defaultFollow']} fields={[
            { key: 'titleSuffix', label: 'Title suffix', hint: 'Added after every page title, e.g. " | Prakritik".' },
            { key: 'defaultIndex', label: 'Indexing', type: 'toggle', toggleLabel: 'Let search engines index the site' },
            { key: 'defaultDescription', label: 'Default meta description', type: 'textarea', span: 'full', count: true, max: 300 },
            { key: 'defaultFollow', label: 'Links', type: 'toggle', toggleLabel: 'Follow links' },
            { key: 'defaultOgImage', label: 'Default social share image', type: 'image' },
          ]} />
          <GroupCard ctx={ctx} group="seo" title="Organization schema" sub="Tells Google who runs the site (logo, phone, social profiles)." keys={['orgName', 'orgLogo', 'orgPhone', 'orgEmail', 'socialLinks', 'searchAction']} fields={[
            { key: 'orgName', label: 'Organization name' }, { key: 'orgPhone', label: 'Phone' },
            { key: 'orgEmail', label: 'Email', type: 'email' }, { key: 'searchAction', label: 'Sitelinks search box', type: 'toggle', toggleLabel: 'Add search box schema' },
            { key: 'orgLogo', label: 'Logo', type: 'image' },
            { key: 'socialLinks', label: 'Social profiles (one URL per line)', type: 'textarea', span: 'full', rows: 3 },
          ]} />
          <GroupCard ctx={ctx} group="seo" title="Sitemap & robots" keys={['productPriority', 'categoryPriority', 'pagePriority', 'blogPriority', 'robotsDisallow']} cols={4} fields={[
            { key: 'productPriority', label: 'Products priority', type: 'number', step: 0.1, max: 1 },
            { key: 'categoryPriority', label: 'Categories', type: 'number', step: 0.1, max: 1 },
            { key: 'pagePriority', label: 'Pages', type: 'number', step: 0.1, max: 1 },
            { key: 'blogPriority', label: 'Blog', type: 'number', step: 0.1, max: 1 },
            { key: 'robotsDisallow', label: 'Hide from search engines (one path per line)', type: 'code', rows: 4 },
          ]}>
            <p className="a-muted a-small a-mb">Live files: <a className="a-link" href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a> · <a className="a-link" href="/robots.txt" target="_blank" rel="noreferrer">/robots.txt</a></p>
          </GroupCard>
          <GroupCard ctx={ctx} group="seo" title="Tracking & verification code" sub="Google Analytics, Search Console, Meta Pixel … pasted as-is. Only add code from services you trust." keys={['headCode', 'bodyCode', 'footerCode']} cols={1} fields={[
            { key: 'headCode', label: 'Inside <head>', type: 'code' },
            { key: 'bodyCode', label: 'Start of <body>', type: 'code', rows: 4 },
            { key: 'footerCode', label: 'End of <body>', type: 'code', rows: 4 },
          ]} />
        </>
      )}
    </Frame>
  );
}

/* ======================= Google reviews ======================= */
export function GoogleReviewsSettings() {
  const [preview, setPreview] = useState(null);
  return (
    <Frame title="Google reviews" sub="Show your Google Business rating and best reviews on the store.">
      {(ctx) => (
        <>
          <GroupCard ctx={ctx} group="googleReviews" title="Widget" fields={[
            { key: 'enabled', label: 'Show', type: 'toggle', toggleLabel: 'Show reviews on the home page', span: 'full' },
            { key: 'placeId', label: 'Google Place ID', hint: 'Find it with Google’s “Place ID finder”.' },
            { key: 'query', label: 'Or business name + city', placeholder: 'Prakritik Sarvpriye Foundation Delhi' },
            { key: 'reviewLink', label: '“Write a review” link', type: 'url', span: 'full' },
            { key: 'title', label: 'Section title' }, { key: 'subtitle', label: 'Subtitle' },
            { key: 'minRating', label: 'Minimum stars shown', type: 'select', numeric: true, options: [[5, '5 stars'], [4, '4+ stars'], [3, '3+ stars'], [1, 'All']] },
            { key: 'limit', label: 'Reviews shown', type: 'number', max: 10 },
            { key: 'language', label: 'Language', placeholder: 'en' }, { key: 'region', label: 'Region', placeholder: 'in' },
            { key: 'cacheMinutes', label: 'Refresh every (minutes)', type: 'number', hint: 'Google charges per call; 720 = twice a day.' },
          ]} />
          <SecretsCard ctx={ctx} groups={['googleReviews']} title="Google Places API key" sub="Google Cloud › enable “Places API (New)” › create a key restricted to that API.">
            <PreviewButton onData={setPreview} />
          </SecretsCard>
          {preview && (
            <Card title={`${preview.name || 'Your business'} · ${preview.rating ?? '–'} ★ from ${preview.total} reviews`}>
              <ul className="a-greviews">
                {preview.reviews.map((r, i) => <li key={i}><b>{r.author}</b><span className="a-stars">{'★'.repeat(Math.round(r.rating))}<i>{'★'.repeat(5 - Math.round(r.rating))}</i></span><p>{r.text}</p><small>{r.when}</small></li>)}
                {!preview.reviews.length && <li className="a-muted">No reviews match the minimum stars.</li>}
              </ul>
            </Card>
          )}
        </>
      )}
    </Frame>
  );
}
function PreviewButton({ onData }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { const d = await adminApi('/settings/test/google-reviews', { method: 'POST' }); toast(d.message); onData(d.data); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return <div className="a-test"><Button icon="google" loading={busy} onClick={run}>Fetch reviews now</Button></div>;
}
