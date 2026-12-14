// components/shared/HelpCard.jsx
// -----------------------------------------------------------------------------
// Side card: "Good to know" facts + "Need help?" links (WhatsApp, contact,
// track order, FAQs).
//
// Why it exists: the client does not want empty space on the left or right
// of any page on wide screens. Pages whose main column is narrow (product
// tabs, policies, FAQs, corporate "How it works") put this card in the empty
// side so the space carries something useful instead of white.
//
// Props:
//   title   heading for the facts list (default "Good to know")
//   facts   array of strings; defaults to the store's delivery / payment facts
//   compact true = smaller padding (for narrow columns)
//   hide    array of link keys to leave out, e.g. ['faqs'] on the FAQs page
// All contact details come from data/contact.js (single source of truth).
// -----------------------------------------------------------------------------
import { Link } from 'react-router-dom';
import { CONTACT } from '../../data/contact.js';
import { SHIPPING, rupees } from '../../lib/pricing.js';
import { useSite } from '../../context/SiteContext.jsx'; // live delivery rules from the admin panel
import './shared.css';

// Default facts: built from the same delivery rules the checkout uses
// (admin panel first, built-in SHIPPING as fallback), so the card never
// disagrees with the real delivery charge.
const defaultFacts = (r = {}) => [
  `Free delivery on orders of ${rupees(r.freeAbove ?? SHIPPING.freeAbove)} or more, otherwise ${rupees(r.fee ?? SHIPPING.fee)}.`,
  `Delivered across India in ${r.eta || SHIPPING.eta}.`,
  'Personalised pieces are made to order and can take 1–2 extra days.',
  'Pay by UPI, cards, net banking or cash on delivery.',
  'Every purchase supports women-led enterprises and artisans.',
];

// The help links, in order. `key` lets a page hide the link to itself.
const LINKS = [
  { key: 'whatsapp', label: 'Chat on WhatsApp', href: CONTACT.whatsapp, external: true },
  { key: 'contact', label: 'Send us a message', to: '/contact' },
  { key: 'track', label: 'Track your order', to: '/track-order' },
  { key: 'faqs', label: 'Read the FAQs', to: '/faqs' },
  { key: 'corporate', label: 'Corporate & bulk orders', to: '/corporate-orders' },
];

export default function HelpCard({ title = 'Good to know', facts, compact = false, hide = [] }) {
  const { rules } = useSite();
  if (!facts) facts = defaultFacts(rules);
  return (
    <aside className={`helpcard${compact ? ' helpcard--compact' : ''}`}>
      {facts?.length > 0 && (
        <>
          <p className="helpcard__title">{title}</p>
          <ul className="helpcard__facts">
            {facts.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </>
      )}
      <p className="helpcard__title">Need help?</p>
      <ul className="helpcard__links">
        {LINKS.filter((l) => !hide.includes(l.key)).map((l) => (
          <li key={l.key}>
            {l.external
              ? <a href={l.href} target="_blank" rel="noreferrer">{l.label} <span aria-hidden="true">→</span></a>
              : <Link to={l.to}>{l.label} <span aria-hidden="true">→</span></Link>}
          </li>
        ))}
      </ul>
      <p className="helpcard__hours">{CONTACT.hours}</p>
    </aside>
  );
}
