// data/homeContent.js
// -----------------------------------------------------------------------------
// All copy, products and image paths for the home page sections BELOW the hero.
// Text comes from the "Prakritik_Webpage" brief. Edit wording here, not in JSX.
//
// PLACEHOLDER PHOTOS: every image path points to /public/images. They are free
// Unsplash photos used only until Prakritik's own product photography exists.
// To swap one: drop the real photo into /public/images and either keep the same
// file name, or change the `img` path below. Frames crop with object-fit: cover,
// so any size / ratio works. `pos` = which part of the photo stays in frame.
//
// PRODUCTS and categories now come from data/products.js (the real catalogue).
// -----------------------------------------------------------------------------

import { CATEGORIES, PRODUCTS as ALL_PRODUCTS, FEATURED_IDS } from './products.js';
import { CONTACT } from './contact.js';

const IMG = (name) => `/images/${name}.jpg`;

/* ----------------------------------------------------------------------------
   1. SHOP OUR PRODUCTS
---------------------------------------------------------------------------- */
export const SHOP = {
  label: 'Shop our products',
  statement: 'Discover products made with creativity, skill and purpose.',
  // Small photos that float around the statement (parallax).
  floaters: [
    { src: '/images/products/eternal-red-rose-ferrero-chocolate-drawer-box.jpg', pos: '50% 50%' },
    { src: '/images/products/lavender-french-rose-reed-diffuser-set.jpg', pos: '50% 50%' },
    { src: '/images/products/couple-mug.jpg', pos: '50% 50%' },
  ],
};

// Category rows: the real store categories (see data/products.js), each with
// a photo from one of its products for the hover preview.
const P = (slug) => `/images/products/${slug}.jpg`;
export const CAT_LOOK = {
  anniversary:  { note: 'Memory boxes and keepsakes', img: P('anniversary-memory-box'), pos: '50% 50%' },
  birthday:     { note: 'Surprise boxes, ready to give', img: P('birthday-surprise-box'), pos: '50% 50%' },
  chocolates:   { note: 'Artisan pralines and truffles', img: P('artisan-heart-praline-truffle-chocolate-box'), pos: '50% 50%' },
  couple:       { note: 'Frames, mugs, lamps, letters', img: P('couple-photo-frame'), pos: '50% 50%' },
  personalized: { note: 'Names, photos, your song', img: P('couple-caricature-frame'), pos: '50% 50%' },
  love:         { note: 'Long-distance, apology, date night', img: P('long-distance-love-box'), pos: '50% 50%' },
  candles:      { note: 'Soy candles, diffusers, aroma sets', img: P('champagne-rose-votive-candle-trio-set'), pos: '50% 50%' },
  valentine:    { note: 'Chocolate, candle and rose hampers', img: P('valentine-velvet-chocolate-candle-hamper'), pos: '50% 50%' },
  wedding:      { note: 'Hampers, return gifts, room decor', img: P('bride-groom-hamper'), pos: '50% 50%' },
};
export const CATEGORY_TILES = CATEGORIES.map((c) => ({ ...c, ...CAT_LOOK[c.slug] }));

/** Tiles for the LIVE categories (admin-managed). A new category without a
    look above uses the photo of its first product. */
export const tilesFor = (categories, products) =>
  categories.map((c) => ({
    ...c,
    ...(CAT_LOOK[c.slug] ?? { note: '', img: products.find((p) => p.category === c.slug)?.img ?? '', pos: '50% 50%' }),
  }));

// The big "zoom-in" moment: one collection photo grows to fill the screen,
// while the four product photos around it drift away.
export const SPOTLIGHT = {
  kicker: 'In focus',
  title: 'The Valentine’s Edit',
  sides: ['The Valentine’s', 'Edit'], // words either side of the small frame
  body: 'Hampers of hand-poured candles, artisan chocolates and preserved roses, packed by hand and ready to give.',
  cta: { label: 'See the Valentine’s edit', href: '/shop?category=valentine' },
  hero: { src: '/images/spotlight-valentine.jpg', pos: '50% 50%', alt: 'A red heart gift box tied with ribbon' },
  around: [
    { src: P('rose-peony-luxury-scented-jar-candle'), pos: '50% 50%' },
    { src: P('artisan-heart-praline-truffle-chocolate-box'), pos: '50% 50%' },
    { src: P('proposal-kit'), pos: '50% 50%' },
    { src: P('champagne-rose-votive-candle-trio-set'), pos: '50% 50%' },
  ],
};

// Featured product cards: the real featured products (catalogue objects).
export const PRODUCTS = FEATURED_IDS.map((id) => ALL_PRODUCTS.find((p) => p.id === id)).filter(Boolean);

/* ----------------------------------------------------------------------------
   2. ABOUT PRAKRITIK
---------------------------------------------------------------------------- */
export const ABOUT = {
  label: 'About Prakritik',
  title: ['More than a marketplace.', 'A platform for meaningful purchases.'],
  paragraphs: [
    'Prakritik aims to connect women entrepreneurs, artisans and community-based producer groups with customers who value quality, craftsmanship and responsible consumption.',
    'Through this initiative, Sarvpriye Foundation seeks to strengthen market access for women-led enterprises and encourage sustainable livelihoods.',
  ],
  closing: 'When you shop with Prakritik, you support the people and skills behind every product.',
  // Who the platform works with (from the brief).
  partners: ['Women-led enterprises', 'Self-Help Groups', 'Artisans', 'Community producers'],
  // "The hands behind" sideways gallery. Captions name the craft only.
  // `shape` matches each photo's natural orientation so subjects aren't cut off:
  //   0 = tall portrait, 1 = wide landscape, 2 = tall portrait arch.
  // pos y values for spinning / clay / ikat were lowered (2026-12-14) so heads
  // are not cut off when the About mosaic crops them into thin wide strips.
  hands: [
    { src: IMG('artisan-spinning'), shape: 0, pos: '50% 14%', craft: 'Spinning', alt: 'A woman spinning yarn on a wooden wheel' },
    { src: IMG('weaver-loom'), shape: 1, pos: '50% 30%', craft: 'Handloom', alt: 'A weaver at a wooden handloom' },
    { src: IMG('artisan-clay-pots'), shape: 2, pos: '50% 12%', craft: 'Clay', alt: 'A woman shaping clay pots' },
    { src: IMG('artisan-chillies'), shape: 1, pos: '50% 35%', craft: 'Spices & foods', alt: 'A smiling woman sitting among piles of red chillies' },
    { src: IMG('hands-weaving-basket'), shape: 0, pos: '50% 50%', craft: 'Cane & basketry', alt: 'Hands weaving a basket' },
    { src: IMG('artisan-pottery-floor'), shape: 1, pos: '65% 45%', craft: 'Terracotta', alt: 'A woman working on pottery' },
    { src: IMG('ikat-weaving'), shape: 1, pos: '70% 8%', craft: 'Ikat', alt: 'A weaver working on ikat cloth' },
  ],
};

/* ----------------------------------------------------------------------------
   3. CORPORATE & BULK ORDERS
---------------------------------------------------------------------------- */
export const CORPORATE = {
  label: 'Corporate & bulk orders',
  title: 'Thoughtful products for meaningful corporate gifting.',
  intro: 'Looking for unique gifts, festive hampers or customised products for your organisation? Prakritik offers curated product collections for:',
  offerings: [
    { name: 'Corporate gifting', img: IMG('product-cane-baskets'), pos: '50% 65%' },
    { name: 'Festive and occasion-based hampers', img: IMG('product-gift-hamper'), pos: '50% 45%' },
    { name: 'Employee welcome kits', img: IMG('product-clay-pot'), pos: '50% 50%' },
    { name: 'Conferences and institutional events', img: IMG('product-terracotta-vases'), pos: '50% 62%' },
    { name: 'Bulk and customised orders', img: IMG('fibre-bundles'), pos: '50% 50%' },
  ],
  help: 'Our team can help you select products and prepare customised collections based on your requirements and budget.',
  // Three simple steps (paraphrased from the brief's sentence above).
  steps: ['Share your requirement', 'We curate a collection', 'Packed and delivered'],
  highlights: [
    { title: 'Flexible budgets', note: 'Curated options from under ₹500 to ₹5,000+ per hamper.' },
    { title: 'Custom packaging', note: 'Personalised gift cards, sleeves and occasion ribbons.' },
    { title: '1-day response', note: 'Dedicated curation and pan-India bulk delivery.' },
  ],
  cta: { label: 'Request a corporate quote', href: '/corporate-orders' },
};

/* ----------------------------------------------------------------------------
   4. A PURCHASE THAT MAKES A DIFFERENCE
---------------------------------------------------------------------------- */
export const IMPACT = {
  title: ['A purchase', 'that makes', 'a difference.'],
  body: 'Every purchase is an opportunity to support women-led enterprises, local artisans and community-based producers.',
  body2: 'Explore our collection and be part of a more inclusive marketplace.',
  cta: { label: 'Shop Prakritik now', href: '/shop' },
  fill: IMG('chevron-weave'), // photo shown INSIDE the big letters
  scatter: [
    { src: IMG('product-beeswax-candles'), pos: '50% 50%' },
    { src: IMG('market-fabric'), pos: '50% 50%' },
    { src: IMG('baskets-wall'), pos: '50% 50%' },
    { src: IMG('textile-blankets'), pos: '50% 50%' },
    { src: IMG('product-terracotta-vases'), pos: '50% 65%' },
    { src: IMG('pottery-painter'), pos: '50% 35%' },
  ],
};

/* ----------------------------------------------------------------------------
   FOOTER
---------------------------------------------------------------------------- */
export const FOOTER = {
  tagline: 'Products with Purpose. Livelihoods with Dignity.',
  initiative: 'An initiative of Sarvpriye Foundation.',
  columns: [
    {
      title: 'Shop',
      links: [
        { label: 'All products', href: '/shop' },
        ...CATEGORY_TILES.slice(0, 5).map((c) => ({ label: c.name, href: `/shop?category=${c.slug}` })),
      ],
    },
    {
      title: 'Help',
      links: [
        { label: 'Track your order', href: '/track-order' },
        { label: 'Contact us', href: '/contact' },
        { label: 'FAQs', href: '/faqs' },
        { label: 'Shipping', href: '/shipping-policy' },
        { label: 'Returns & refunds', href: '/returns-refunds' },
        { label: 'Privacy', href: '/privacy-policy' },
        { label: 'Terms', href: '/terms' },
      ],
    },
    {
      title: 'Prakritik',
      links: [
        { label: 'About Prakritik', href: '/about' },
        { label: 'Corporate Orders', href: '/corporate-orders' },
        { label: 'Gifting Journal', href: '/journal' },
        { label: 'Sign in', href: '/login' },
      ],
    },
    {
      // Contact column: values come from data/contact.js (placeholders until
      // Prakritik's real email, phone and address are in).
      title: 'Contact',
      links: [
        { label: CONTACT.email, href: `mailto:${CONTACT.email}` },
        { label: CONTACT.phone, href: CONTACT.phoneHref },
        { label: 'WhatsApp', href: CONTACT.whatsapp },
        { label: CONTACT.addressShort, href: CONTACT.mapHref },
      ],
    },
  ],
};
