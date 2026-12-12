// server/src/services/mailer.js
// -----------------------------------------------------------------------------
// Email, set up in Admin > Credentials & SMTP.
//   driver 'log'  (default) emails are only written to the server log: safe
//                 while testing, nothing leaves the machine
//   driver 'smtp' sent through the SMTP server (Titan, Gmail, Zoho ...)
// Sending never throws: a mail failure must not fail an order.
// -----------------------------------------------------------------------------
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { getSettings } from '../models/Setting.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Send one email. Returns { ok, logged?, error? }. */
export async function sendMail({ to, subject, html, text }, { throwErrors = false } = {}) {
  const s = await getSettings();
  const m = s.smtp;
  if (!to) return { ok: false, error: 'No recipient' };
  if (m.driver !== 'smtp' || !m.host) {
    console.log(`[mail:log] to=${to} subject="${subject}"`);
    return { ok: true, logged: true };
  }
  try {
    const transport = nodemailer.createTransport({
      host: m.host,
      port: Number(m.port) || 587,
      secure: m.encryption === 'ssl',
      requireTLS: m.encryption === 'tls',
      auth: m.user ? { user: m.user, pass: config.smtpPassword || '' } : undefined,
      connectionTimeout: 10_000,
    });
    await transport.sendMail({ from: { name: m.fromName || s.general.siteName, address: m.fromEmail || m.user }, to, subject, html, text });
    return { ok: true };
  } catch (err) {
    console.log('[mail] failed:', err.message);
    if (throwErrors) throw err;
    return { ok: false, error: err.message };
  }
}

/* A plain, readable email layout in the store's colours. */
function layout(title, body, siteName) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#16211a">
  <p style="font-size:20px;font-weight:bold;color:#1f3d2c;margin:24px 0 8px">${esc(siteName)}</p>
  <h1 style="font-size:18px;margin:0 0 16px">${esc(title)}</h1>${body}
  <p style="color:#5a665d;font-size:12px;margin-top:32px;border-top:1px solid #dfe4d8;padding-top:12px">${esc(siteName)}</p></div>`;
}
const rows = (items) => items.map((i) => `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.qty}</td><td style="text-align:right">₹${(i.price * i.qty).toLocaleString('en-IN')}</td></tr>`).join('');

/** Admin alert + customer confirmation for a new order (settings decide which). */
export async function orderEmails(order, siteUrl = '') {
  const s = await getSettings();
  const name = s.general.siteName;
  const table = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows(order.items)}
    <tr><td style="padding-top:8px;border-top:1px solid #dfe4d8"><b>Total</b></td><td style="text-align:right;padding-top:8px;border-top:1px solid #dfe4d8"><b>₹${order.total.toLocaleString('en-IN')}</b></td></tr></table>`;
  const adminTo = s.smtp.adminAlertEmail || s.general.adminEmail;
  if (s.smtp.orderAlerts && adminTo) {
    await sendMail({ to: adminTo, subject: `New order ${order.orderNumber} · ₹${order.total}`, html: layout(`New order ${order.orderNumber}`, `<p>${esc(order.contact.name)} · ${esc(order.contact.phone)} · ${order.payment.method.toUpperCase()}</p>${table}`, name) });
  }
  if (s.smtp.customerConfirmations && order.contact.email) {
    const link = siteUrl ? `<p><a href="${esc(siteUrl)}/order/${esc(order.orderNumber)}?k=${esc(order.accessKey)}" style="color:#1f3d2c">View your order</a></p>` : '';
    await sendMail({ to: order.contact.email, subject: `Your ${name} order ${order.orderNumber}`, html: layout('Thank you for your order', `<p>Hi ${esc(order.contact.name)}, we have received your order <b>${esc(order.orderNumber)}</b>.</p>${table}${link}`, name) });
  }
}

/** Admin alert for any new enquiry / RFQ. */
export async function adminAlert(subject, lines) {
  const s = await getSettings();
  const to = s.smtp.adminAlertEmail || s.general.adminEmail;
  if (!to) return;
  await sendMail({ to, subject, html: layout(subject, lines.map((l) => `<p style="margin:4px 0">${esc(l)}</p>`).join(''), s.general.siteName) });
}
