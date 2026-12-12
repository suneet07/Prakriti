// admin/pages/Settings.jsx
// -----------------------------------------------------------------------------
// Settings in three tabs:
//   Store      name, support contact, GSTIN + invoice address
//   Payments   COD on/off, Razorpay on/off, key status (test/live), webhook URL, test button
//   Shipping   Shiprocket status (live/mock), pickup, default parcel size, webhook URL, test button
// API keys are NOT editable here on purpose: they live in server/.env so they
// never pass through the browser or sit in the database.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { adminApi } from '../lib/adminApi.js';
import { useAdminAuth } from '../context/AdminAuth.jsx';
import Icon from '../components/Icon.jsx';
import { Badge, Button, Card, ErrorNote, Field, PageHead, Skeleton, Tabs, Toggle, useToast } from '../components/ui.jsx';

/* Read-only "copy me" box (webhook URLs). */
function CopyBox({ value }) {
  const toast = useToast();
  return (
    <div className="a-copy">
      <code>{value}</code>
      <button type="button" className="a-iconbtn" onClick={() => navigator.clipboard?.writeText(value).then(() => toast('Copied'))} aria-label="Copy"><Icon name="copy" /></button>
    </div>
  );
}

/* One line of the "is it configured?" checklist. */
const Check = ({ ok, children, warn }) => (
  <li className={ok ? 'is-ok' : warn ? 'is-warn' : 'is-bad'}><Icon name={ok ? 'check' : 'alert'} size={15} /> <span>{children}</span></li>
);

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'store';
  const { can } = useAdminAuth();
  const toast = useToast();
  const { data, error, reload, setData } = useApi('/settings');
  const [f, setF] = useState(null);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState('');
  const ro = !can('settings.update');

  useEffect(() => { if (data) setF(structuredClone(data.settings)); }, [data]);

  const save = async (keys) => {
    setBusy('save');
    setErrs({});
    try {
      const body = Object.fromEntries(keys.map((k) => [k, f[k]]));
      const d = await adminApi('/settings', { method: 'PATCH', body });
      setData(d);
      toast('Settings saved');
    } catch (e) { setErrs(e.details || {}); toast.error(e.message); } finally { setBusy(''); }
  };
  const test = async (which) => {
    setBusy(which);
    try { const d = await adminApi(`/settings/test/${which}`, { method: 'POST' }); toast(d.message); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (!f) return <Skeleton h={400} />;
  const I = data.integrations;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));

  return (
    <>
      <PageHead title="Settings" sub="Store details, payments and shipping." />
      <Tabs value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={[{ value: 'store', label: 'Store & invoice' }, { value: 'payments', label: 'Payments' }, { value: 'shipping', label: 'Shipping' }]} />

      <fieldset disabled={ro} className="a-settings">
        {tab === 'store' && (
          <Card title="Store details" sub="Printed on GST invoices and shown to customers.">
            <div className="a-form a-form--2">
              <Field label="Store name"><input className="a-input" value={f.storeName} onChange={set('storeName')} /></Field>
              <Field label="GSTIN" error={errs.gstin} hint="15 characters, e.g. 07ABCDE1234F1Z5"><input className="a-input a-mono" value={f.gstin} onChange={set('gstin')} maxLength={15} /></Field>
              <Field label="Support email" error={errs.supportEmail}><input className="a-input" type="email" value={f.supportEmail} onChange={set('supportEmail')} /></Field>
              <Field label="Support phone"><input className="a-input" value={f.supportPhone} onChange={set('supportPhone')} /></Field>
              <Field label="Registered address (for invoices)" className="a-span-2"><textarea className="a-input" rows={2} value={f.invoiceAddress} onChange={set('invoiceAddress')} maxLength={300} /></Field>
              <Field label="Default low-stock alert" hint="Used for new products"><input className="a-input" type="number" min="0" value={f.lowStockDefault} onChange={set('lowStockDefault')} /></Field>
            </div>
            {!ro && <div className="a-card__btns a-card__btns--end"><Button tone="primary" loading={busy === 'save'} onClick={() => save(['storeName', 'gstin', 'supportEmail', 'supportPhone', 'invoiceAddress', 'lowStockDefault'])}>Save</Button></div>}
          </Card>
        )}

        {tab === 'payments' && (
          <div className="a-grid a-grid--2">
            <Card title="Checkout options" sub="What customers can choose at checkout.">
              <div className="a-form">
                {errs.codEnabled && <p className="a-field__error">{errs.codEnabled}</p>}
                <Toggle checked={f.codEnabled} onChange={set('codEnabled')} label="Cash on Delivery" />
                <Toggle checked={f.razorpayEnabled} onChange={set('razorpayEnabled')} label="Pay online with Razorpay (UPI, cards, net banking, wallets)" disabled={!I.razorpay.configured} />
                {!I.razorpay.configured && <p className="a-muted a-small">Razorpay switches on once its keys are in server/.env.</p>}
              </div>
              {!ro && <div className="a-card__btns a-card__btns--end"><Button tone="primary" loading={busy === 'save'} onClick={() => save(['codEnabled', 'razorpayEnabled'])}>Save</Button></div>}
            </Card>

            <Card title={<span className="a-flex">Razorpay {I.razorpay.configured ? <Badge tone={I.razorpay.testMode ? 'warn' : 'ok'}>{I.razorpay.testMode ? 'Test mode' : 'Live'}</Badge> : <Badge tone="bad">Not set up</Badge>}</span>}>
              <ul className="a-checks">
                <Check ok={I.razorpay.configured}>API keys {I.razorpay.configured ? <code>{I.razorpay.keyId}</code> : <>missing: add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> to server/.env</>}</Check>
                <Check ok={I.razorpay.webhook} warn>Webhook secret {I.razorpay.webhook ? 'set' : <>not set (<code>RAZORPAY_WEBHOOK_SECRET</code>), optional but recommended</>}</Check>
              </ul>
              <p className="a-field__label">Webhook URL (Razorpay Dashboard › Webhooks; events payment.captured, payment.failed, refund.processed)</p>
              <CopyBox value={I.razorpay.webhookUrl} />
              <p className="a-muted a-small">Use <b>rzp_test_</b> keys while testing: no real money moves. Switch to live keys only when the store goes live.</p>
              {!ro && <div className="a-card__btns"><Button icon="refresh" loading={busy === 'razorpay'} onClick={() => test('razorpay')}>Test connection</Button></div>}
            </Card>
          </div>
        )}

        {tab === 'shipping' && (
          <div className="a-grid a-grid--2">
            <Card title={<span className="a-flex">Shiprocket {I.shiprocket.live ? <Badge tone="ok">Live</Badge> : <Badge tone="warn">Mock mode</Badge>}</span>}
              sub={I.shiprocket.live ? 'Shipments are created on your Shiprocket account.' : 'Without credentials every shipping step is simulated so you can practise the flow.'}>
              <ul className="a-checks">
                <Check ok={I.shiprocket.configured}>API user {I.shiprocket.configured ? <code>{I.shiprocket.email}</code> : <>missing: add <code>SHIPROCKET_EMAIL</code> and <code>SHIPROCKET_PASSWORD</code> to server/.env (Shiprocket › Settings › API › Create API user)</>}</Check>
                <Check ok={!!I.shiprocket.pickupLocation}>Pickup location name <code>{I.shiprocket.pickupLocation}</code> (must match Shiprocket › Pickup Addresses)</Check>
                <Check ok>Pickup PIN <code>{I.shiprocket.pickupPincode}</code></Check>
                <Check ok={I.shiprocket.webhook} warn>Tracking webhook {I.shiprocket.webhook ? 'token set' : <>not set (<code>SHIPROCKET_WEBHOOK_TOKEN</code>), optional</>}</Check>
              </ul>
              <p className="a-field__label">Webhook URL (Shiprocket › Settings › API › Webhooks)</p>
              <CopyBox value={I.shiprocket.webhookUrl} />
              {!ro && <div className="a-card__btns"><Button icon="refresh" loading={busy === 'shiprocket'} onClick={() => test('shiprocket')}>Test connection</Button></div>}
            </Card>

            <Card title="Default parcel" sub="Pre-filled when you create a shipment. Change per order if needed.">
              {errs.defaultPackage && <p className="a-field__error">{errs.defaultPackage}</p>}
              <div className="a-form a-form--2">
                {[['weight', 'Weight (kg)', 0.05], ['length', 'Length (cm)', 1], ['breadth', 'Breadth (cm)', 1], ['height', 'Height (cm)', 1]].map(([k, l, st]) => (
                  <Field key={k} label={l}><input className="a-input" type="number" min={st} step={st} value={f.defaultPackage[k]} onChange={(e) => setF((x) => ({ ...x, defaultPackage: { ...x.defaultPackage, [k]: e.target.value } }))} /></Field>
                ))}
              </div>
              <p className="a-muted a-small">Couriers charge on the higher of actual weight and volume weight (L × B × H ÷ 5000). Volume weight now: <b>{((f.defaultPackage.length * f.defaultPackage.breadth * f.defaultPackage.height) / 5000).toFixed(2)} kg</b>.</p>
              {!ro && <div className="a-card__btns a-card__btns--end"><Button tone="primary" loading={busy === 'save'} onClick={() => save(['defaultPackage'])}>Save</Button></div>}
            </Card>
          </div>
        )}
      </fieldset>

      <Card title="Admin sessions" className="a-mt">
        <ul className="a-checks">
          <Check ok>Staff are signed out after {I.session.hours} hours without activity (ADMIN_SESSION_HOURS).</Check>
          <Check ok={I.session.ownSecret} warn>{I.session.ownSecret ? 'Own SESSION_SECRET is set.' : 'SESSION_SECRET is not set; a value derived from JWT_SECRET is used. Set your own in server/.env.'}</Check>
          <Check ok>Sessions live on the server: blocking a staff member signs them out on their next click.</Check>
        </ul>
      </Card>
    </>
  );
}
