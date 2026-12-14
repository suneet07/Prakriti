// server/src/services/shiprocket.js
// -----------------------------------------------------------------------------
// Shiprocket shipping API, without an SDK (plain fetch).
// Docs: https://apidocs.shiprocket.in/
//
// Flow for one order (each step is a button on the admin order page):
//   1. createShipment(order)      -> Shiprocket order + shipment id
//   2. checkServiceability(...)   -> list of couriers + rates for the pincode
//   3. assignAwb(shipmentId, id)  -> AWB (tracking) number from the chosen courier
//   4. schedulePickup(shipmentId) -> courier pickup from our warehouse
//   5. generateLabel / generateManifest -> PDFs to print and stick on the box
//   6. trackAwb(awb)              -> live tracking events
//   7. cancelShipment(srOrderId)  -> cancel before pickup
//
// Login: Shiprocket uses an "API user" email + password (Settings > API >
// Configure > Create an API user). We log in once, keep the token in memory
// for 9 days (Shiprocket tokens last 10), and log in again when it expires.
//
// MOCK MODE: Shiprocket has no public sandbox. Until SHIPROCKET_EMAIL and
// SHIPROCKET_PASSWORD are set (or when SHIPROCKET_MOCK=true), every call
// returns realistic FAKE data, so the whole admin flow can be clicked through
// and tested without an account. Mock responses are clearly marked mock: true.
// -----------------------------------------------------------------------------
import { config } from '../config.js';

const BASE = 'https://apiv2.shiprocket.in/v1/external';

/** true when real Shiprocket credentials are configured (and mock is off). */
export const shiprocketLive = () => Boolean(config.shiprocketEmail && config.shiprocketPassword && !config.shiprocketMock && !config.shiprocketDisabled);

/* ---------- Auth token (cached in memory) ---------- */
let token = null;
let tokenExpires = 0;

async function getToken() {
  if (token && Date.now() < tokenExpires) return token;
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.shiprocketEmail, password: config.shiprocketPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(`Shiprocket login failed: ${data.message || res.status}`);
  token = data.token;
  tokenExpires = Date.now() + 9 * 24 * 60 * 60 * 1000; // refresh a day early
  return token;
}

/** One authenticated call. Retries once with a fresh token on 401. */
async function sr(path, { method = 'GET', body } = {}, retried = false) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !retried) { token = null; return sr(path, { method, body }, true); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Shiprocket puts the reason in message, or in errors{field:[..]}
    const why = data.message || (data.errors && Object.values(data.errors).flat().join(' ')) || res.status;
    throw new Error(`Shiprocket: ${why}`);
  }
  return data;
}

/* ---------- Mock helpers ---------- */
const rnd = (n) => Math.floor(Math.random() * n);
const mockId = () => 100000000 + rnd(899999999);

/* Format a Date as Shiprocket wants it: "YYYY-MM-DD HH:mm". */
const srDate = (d) => new Date(d).toISOString().slice(0, 16).replace('T', ' ');

/**
 * 1. Create the order + shipment on Shiprocket.
 * pkg = { weight (kg), length, breadth, height (cm) } chosen in the admin panel.
 */
export async function createShipment(order, pkg) {
  const payload = {
    order_id: order.orderNumber,
    order_date: srDate(order.createdAt),
    pickup_location: config.shiprocketPickupLocation, // must match a pickup address name in Shiprocket
    billing_customer_name: order.contact.name,
    billing_last_name: '',
    billing_address: order.address.line1,
    billing_address_2: order.address.line2 || '',
    billing_city: order.address.city,
    billing_pincode: order.address.pincode,
    billing_state: order.address.state,
    billing_country: 'India',
    billing_email: order.contact.email,
    billing_phone: order.contact.phone,
    shipping_is_billing: true,
    order_items: order.items.map((it) => ({
      name: it.name,
      sku: it.slug,
      units: it.qty,
      selling_price: it.price,
    })),
    payment_method: order.payment.method === 'cod' ? 'COD' : 'Prepaid',
    // AUDIT FIX (COD over-charge): Shiprocket works out the amount to collect
    // as  sub_total + shipping_charges + transaction_charges - total_discount.
    // We used to send sub_total = order TOTAL (already incl. delivery) AND the
    // delivery fee again, so the courier would ask a COD customer for the
    // delivery fee twice. Now the parts add up to exactly order.total:
    //   sub_total            goods (incl. any GST added on top)
    //   shipping_charges     delivery fee
    //   transaction_charges  COD fee
    //   total_discount       coupon discount
    shipping_charges: order.shipping || 0,
    transaction_charges: order.codFee || 0,
    total_discount: order.discount || 0,
    sub_total: order.total - (order.shipping || 0) - (order.codFee || 0) + (order.discount || 0),
    length: pkg.length,
    breadth: pkg.breadth,
    height: pkg.height,
    weight: pkg.weight,
  };

  if (!shiprocketLive()) {
    return { mock: true, order_id: mockId(), shipment_id: mockId(), status: 'NEW' };
  }
  return sr('/orders/create/adhoc', { method: 'POST', body: payload });
}

/** 2. Which couriers deliver to this pincode, and at what price. */
export async function checkServiceability({ deliveryPincode, weight, cod, declaredValue }) {
  if (!shiprocketLive()) {
    // Three fake couriers so the panel can show a choice.
    const base = 45 + weight * 30;
    return {
      mock: true,
      couriers: [
        { id: 1, name: 'Delhivery Surface (mock)', rate: Math.round(base), etd: '4-5 days', cod: true, rating: 4.3 },
        { id: 2, name: 'Xpressbees (mock)', rate: Math.round(base * 1.1), etd: '3-4 days', cod: true, rating: 4.1 },
        { id: 3, name: 'Blue Dart Air (mock)', rate: Math.round(base * 1.9), etd: '1-2 days', cod: false, rating: 4.6 },
      ].filter((c) => !cod || c.cod),
    };
  }
  const q = new URLSearchParams({
    pickup_postcode: config.shiprocketPickupPincode,
    delivery_postcode: deliveryPincode,
    weight: String(weight),
    cod: cod ? '1' : '0',
    declared_value: String(declaredValue || 0),
  });
  const data = await sr(`/courier/serviceability/?${q}`);
  const list = data?.data?.available_courier_companies ?? [];
  return {
    couriers: list.map((c) => ({
      id: c.courier_company_id,
      name: c.courier_name,
      rate: c.rate,
      etd: c.etd || `${c.estimated_delivery_days} days`,
      cod: c.cod === 1,
      rating: c.rating,
    })),
  };
}

/** 3. Get an AWB (tracking number). courierId optional: Shiprocket picks the recommended one. */
export async function assignAwb(shipmentId, courierId) {
  if (!shiprocketLive()) {
    return { mock: true, awb: `MOCK${Date.now().toString().slice(-9)}`, courierName: courierId ? `Courier #${courierId} (mock)` : 'Delhivery Surface (mock)', courierId: courierId || 1 };
  }
  const data = await sr('/courier/assign/awb', { method: 'POST', body: { shipment_id: shipmentId, ...(courierId ? { courier_id: courierId } : {}) } });
  const d = data?.response?.data ?? {};
  if (!d.awb_code) throw new Error(`Shiprocket: ${data?.message || 'AWB not assigned'}`);
  return { awb: d.awb_code, courierName: d.courier_name, courierId: d.courier_company_id };
}

/** 4. Ask the courier to pick the parcel up. */
export async function schedulePickup(shipmentId) {
  if (!shiprocketLive()) {
    const at = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return { mock: true, pickupScheduledAt: at, token: `PKP${rnd(99999)}` };
  }
  const data = await sr('/courier/generate/pickup', { method: 'POST', body: { shipment_id: [shipmentId] } });
  const d = data?.response ?? {};
  return { pickupScheduledAt: d.pickup_scheduled_date ? new Date(d.pickup_scheduled_date) : new Date(), token: d.pickup_token_number };
}

/** 5a. Shipping label PDF (stick it on the box). Returns a URL. */
export async function generateLabel(shipmentId) {
  if (!shiprocketLive()) return { mock: true, url: '' };
  const data = await sr('/courier/generate/label', { method: 'POST', body: { shipment_id: [shipmentId] } });
  return { url: data.label_url || '' };
}

/** 5b. Manifest PDF (hand it to the courier at pickup). Returns a URL. */
export async function generateManifest(shipmentId) {
  if (!shiprocketLive()) return { mock: true, url: '' };
  const data = await sr('/manifests/generate', { method: 'POST', body: { shipment_id: [shipmentId] } });
  return { url: data.manifest_url || '' };
}

/** 6. Tracking events for an AWB, newest first. */
export async function trackAwb(awb) {
  if (!shiprocketLive()) {
    return {
      mock: true,
      status: 'In Transit',
      events: [
        { at: new Date(), status: 'In Transit', location: 'Delhi Hub (mock)' },
        { at: new Date(Date.now() - 6 * 3600e3), status: 'Picked Up', location: 'Warehouse (mock)' },
      ],
    };
  }
  const data = await sr(`/courier/track/awb/${encodeURIComponent(awb)}`);
  const t = data?.tracking_data ?? {};
  return {
    status: t.shipment_track?.[0]?.current_status || '',
    trackUrl: t.track_url || '',
    events: (t.shipment_track_activities ?? []).map((e) => ({ at: new Date(e.date), status: e.activity, location: e.location })),
  };
}

/** 7. Cancel the Shiprocket order (only before pickup). */
export async function cancelShipment(srOrderId) {
  if (!shiprocketLive()) return { mock: true };
  return sr('/orders/cancel', { method: 'POST', body: { ids: [srOrderId] } });
}
