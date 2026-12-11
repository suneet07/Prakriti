// data/pages.js
// -----------------------------------------------------------------------------
// Help + policy pages: contact details, FAQs, shipping, returns, privacy, terms.
//
// DRAFT COPY: the old store's policy pages were generic templates, so these
// were written for Prakritik from the rules the store actually uses (prices
// incl. 18% GST, free delivery from ₹999 else ₹79, 4–6 business days, COD and
// Razorpay, personalised items made to order). Please have them reviewed
// (ideally by someone who knows consumer law) before launch.
//
// Section format: { h: 'heading', p: ['paragraph', ...], list: ['item', ...] }
// -----------------------------------------------------------------------------
import { SHIPPING } from '../lib/pricing.js';

export const CONTACT = {
  email: 'hello@lovesmaking.in',
  phone: '+91 85860 46249',
  phoneHref: 'tel:+918586046249',
  whatsapp: 'https://wa.me/918586046249',
  address: 'E-44/A, 2nd Floor, Block E, Jawahar Park, Laxmi Nagar, Delhi 110092',
  mapHref: 'https://maps.google.com/?q=E-44/A+Jawahar+Park+Laxmi+Nagar+Delhi+110092',
  hours: 'Monday to Saturday, 10:00 AM to 7:00 PM IST',
};

const UPDATED = 'December 2026';

export const FAQS = [
  {
    group: 'Orders & delivery',
    items: [
      { q: 'How long does delivery take?', a: `Most orders arrive in ${SHIPPING.eta} anywhere in India. Personalised items are made to order and can take 1–2 extra days.` },
      { q: 'How much is delivery?', a: `Free on orders of ₹${SHIPPING.freeAbove} or more. Below that, a flat ₹${SHIPPING.fee}.` },
      { q: 'How do I track my order?', a: 'Use the Track order page with your order number (it starts with PRK-) and the email or phone you used at checkout. If you were signed in, it is also under My orders.' },
      { q: 'Can I change my address after ordering?', a: 'Yes, until the order is shipped. Write to us or WhatsApp us with your order number as soon as you can.' },
    ],
  },
  {
    group: 'Payments',
    items: [
      { q: 'Which payment methods do you accept?', a: 'UPI, credit and debit cards, net banking and wallets through Razorpay, and Cash on Delivery at no extra charge.' },
      { q: 'Are prices inclusive of GST?', a: 'Yes. All prices include 18% GST; the GST amount is shown at checkout and on your order.' },
      { q: 'My payment failed but money was deducted. What now?', a: 'Failed payments are refunded automatically by your bank, usually within 5–7 working days. Your order page will show “waiting for payment”, and you can retry from there.' },
    ],
  },
  {
    group: 'Personalisation',
    items: [
      { q: 'What can I personalise?', a: 'Products marked “Personalisable” accept names (up to 60 characters) and a card message (up to 200 characters). Fill them in on the product page before adding to cart.' },
      { q: 'Can I see a preview?', a: 'For frames, lamps and caricatures we share a preview on WhatsApp or email before production when needed.' },
    ],
  },
  {
    group: 'Returns & corporate',
    items: [
      { q: 'Can I return a product?', a: 'Unused, non-personalised items can be returned within 7 days of delivery. Damaged or wrong items are always replaced. See the Returns & refunds page.' },
      { q: 'Do you take bulk or corporate orders?', a: 'Yes: festive hampers, employee welcome kits, event gifts and custom collections. Send a requirement on the Corporate orders page and we’ll reply within one working day.' },
    ],
  },
];

export const POLICIES = {
  'shipping-policy': {
    title: 'Shipping policy',
    lede: 'How and when your gifts reach you.',
    updated: UPDATED,
    sections: [
      { h: 'Where we deliver', p: ['We deliver across India through trusted courier partners. A few remote PIN codes may take longer; we will contact you if your PIN code is not serviceable.'] },
      { h: 'Delivery charges', list: [`Free delivery on orders of ₹${SHIPPING.freeAbove} or more.`, `A flat ₹${SHIPPING.fee} on orders below ₹${SHIPPING.freeAbove}.`, 'No extra charge for Cash on Delivery.'] },
      { h: 'Delivery time', p: [`Orders are usually delivered in ${SHIPPING.eta}. Personalised and handmade items are made to order and can take 1–2 extra days. Delivery times may be longer during festivals and sales.`] },
      { h: 'Tracking', p: ['Once your order ships we update its status. Follow it on the Track order page using your order number and the email or phone used at checkout.'] },
      { h: 'Damaged parcels', p: ['If the outer box looks damaged, please record a short unboxing video and contact us within 48 hours of delivery so we can replace the item.'] },
    ],
  },
  'returns-refunds': {
    title: 'Returns & refunds',
    lede: 'We want every gift to arrive just right.',
    updated: UPDATED,
    sections: [
      { h: 'Returns', p: ['Unused, non-personalised items in their original packaging can be returned within 7 days of delivery. Write to us with your order number to start a return.'] },
      { h: 'Items we can’t take back', list: ['Personalised or made-to-order products (names, photos, messages), unless they arrive damaged or wrong.', 'Food items such as chocolates, once delivered.', 'Candles and diffusers that have been used.'] },
      { h: 'Damaged or wrong items', p: ['If something arrives damaged, defective or different from what you ordered, contact us within 48 hours of delivery with photos or an unboxing video. We will send a replacement or a full refund, at no cost to you.'] },
      { h: 'Refunds', p: ['Approved refunds go back to the original payment method within 5–7 working days. Cash on Delivery orders are refunded by bank transfer or UPI to an account you share with us.'] },
      { h: 'Cancellations', p: ['You can cancel any order before it ships. Personalised items can be cancelled only before production starts.'] },
    ],
  },
  'privacy-policy': {
    title: 'Privacy policy',
    lede: 'What we collect, why, and how we look after it.',
    updated: UPDATED,
    sections: [
      { h: 'What we collect', list: ['Your name, email, phone and delivery address when you order, request a quote or contact us.', 'Your Google account name, email and photo if you sign in with Google.', 'The items you order and your personalisation text.', 'Basic technical data (like your browser) needed to run the site securely.'] },
      { h: 'How we use it', p: ['To process and deliver your orders, to reply to your messages, to keep your account signed in, and to improve the shop. We do not sell your personal data.'] },
      { h: 'Payments', p: ['Online payments are handled by Razorpay. Your card or bank details go directly to Razorpay and are never stored on our servers.'] },
      { h: 'Cookies', p: ['We use one essential cookie to keep you signed in, and your browser’s local storage to remember your cart. We do not use advertising cookies.'] },
      { h: 'Your choices', p: ['You can ask us for a copy of your data, or ask us to correct or delete it, by writing to us at the email on the Contact page.'] },
    ],
  },
  terms: {
    title: 'Terms & conditions',
    lede: 'The simple rules for using the Prakritik shop.',
    updated: UPDATED,
    sections: [
      { h: 'About us', p: ['Prakritik is an initiative of Sarvpriye Foundation, selling products made by women-led enterprises, self-help groups and artisans.'] },
      { h: 'Products and prices', p: ['All prices are in Indian rupees and include 18% GST. Handmade products can vary slightly in colour, size and finish from their photos. We may correct obvious pricing errors before an order ships, and will contact you if so.'] },
      { h: 'Orders', p: ['An order is confirmed once you receive an order number. We may cancel an order (with a full refund) if an item is unavailable or the delivery address cannot be served.'] },
      { h: 'Personalisation', p: ['You are responsible for the names and messages you provide. We may decline text that is offensive or infringes someone else’s rights.'] },
      { h: 'Governing law', p: ['These terms are governed by the laws of India, and courts in Delhi have jurisdiction.'] },
    ],
  },
};
