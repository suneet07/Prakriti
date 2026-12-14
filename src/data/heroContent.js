// data/heroContent.js
// -----------------------------------------------------------------------------
// All copy + nav data for the home banner, kept out of the JSX so the client
// can edit wording without touching components. Text is taken from the
// "Prakritik_Webpage" brief.
//
// Later (MERN): CATEGORIES can come from GET /api/categories instead of this
// static array — the components only need { name, slug }.
// -----------------------------------------------------------------------------

// Final navigation from the brief: Home, Shop Products, About, Corporate Orders, My Cart.
export const NAV_LINKS = [
  { label: 'Home', href: '#top' },
  { label: 'Shop Products', href: '/shop', hasMenu: true }, // opens category menu
  { label: 'About Prakritik', href: '/about' }, // own page (was the #about home section)
  { label: 'Corporate Orders', href: '/corporate-orders' },
  { label: 'Journal', href: '/journal' },
];

// Product categories: the real store categories (single source: data/products.js).
export { CATEGORIES } from './products.js'; // built-in fallback; live list: useCatalog()

// Hero copy.
export const HERO = {
  // Headline is split into two lines; Hero.jsx animates it word by word.
  line1: ['Products', 'with'],
  line1End: 'Purpose.',            // comes after the woven "loom" capsule
  line2: ['Livelihoods', 'with', 'Dignity.'],

  // Kept under 20 words so the hero fits one screen.
  intro:
    'Handmade by women-led community enterprises. Every purchase supports local livelihoods and helps craft reach wider markets.',
  support:
    'Every purchase supports local livelihoods and helps community enterprises reach wider markets.',
  initiative: 'An initiative of Sarvpriye Foundation',

  primaryCta: { label: 'Shop Now', href: '#shop' },
  secondaryCta: { label: 'Corporate Orders', href: '#corporate' },

  // Corporate panel (bottom-right tile).
  corporate: {
    title: 'Thoughtful gifts for your organisation',
    body: 'Festive hampers, employee welcome kits and customised bulk orders, curated to your budget.',
    cta: 'Request a corporate quote',
  },
};
