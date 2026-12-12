// server/src/models/content.js
// -----------------------------------------------------------------------------
// The smaller admin-managed collections, kept together in one file:
//
//   Attribute     product attributes (Colour, Size) and their values
//   Coupon        discount codes used at checkout
//   Quotation     RFQ (request for quote) from a "Quotation" product page
//   Banner        homepage hero / offer banners
//   MenuItem      header and footer links, by location
//   CmsPage       About, Contact, policies, FAQs ... (rich text + SEO)
//   BlogPost      journal articles (rich text + SEO)
//   BlogCategory  blog categories
//   Partner       brand / partner logos for a slider
//   TeamMember    people for the Team section
//   SeoPage       SEO for fixed pages (home, shop, contact ...)
//   Notification  admin bell: new orders, quotes, enquiries, low stock
//
// Anything with deletedAt goes to the Recycle Bin when deleted (deletedAt set)
// and can be restored, or removed for good by someone with trash.purge.
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import { SEO_FIELDS } from '../../../src/lib/seo.js';

const { Schema } = mongoose;
const opts = { timestamps: true };
const deletedAt = { type: Date, default: null, index: true };
const status = (values = ['active', 'inactive'], def = 'active') => ({ type: String, enum: values, default: def, index: true });

/* The shared SEO block (see src/lib/seo.js), embedded in pages, posts, products. */
export const seoSchema = new Schema(
  Object.fromEntries(Object.entries(SEO_FIELDS).map(([k, v]) => [k, { type: typeof v === 'boolean' ? Boolean : String, default: v }])),
  { _id: false }
);

/* ---------- Catalogue ---------- */
export const Attribute = mongoose.model('Attribute', new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  type: { type: String, enum: ['color', 'option'], default: 'option' }, // color = swatches
  status: status(),
  sortOrder: { type: Number, default: 0 },
  values: [{ _id: false, label: { type: String, required: true }, slug: { type: String, required: true }, color: { type: String, default: '' } }],
  deletedAt,
}, opts));

export const Coupon = mongoose.model('Coupon', new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  description: { type: String, default: '' },
  type: { type: String, enum: ['fixed', 'percent'], default: 'percent' },
  value: { type: Number, required: true, min: 0 },
  minOrder: { type: Number, default: 0, min: 0 },    // ₹, item subtotal needed
  maxDiscount: { type: Number, default: 0, min: 0 }, // ₹, 0 = no cap (percent coupons)
  maxUses: { type: Number, default: 0, min: 0 },     // 0 = unlimited
  perCustomer: { type: Number, default: 0, min: 0 }, // 0 = unlimited uses per email
  uses: { type: Number, default: 0 },
  validFrom: { type: Date, default: null },
  validUntil: { type: Date, default: null },
  active: { type: Boolean, default: true },
  deletedAt,
}, opts));

export const Quotation = mongoose.model('Quotation', new Schema({
  number: { type: String, unique: true },             // RFQ-XXXXX
  product: { slug: String, name: String, img: String },
  quantity: { type: Number, default: 1 },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, default: '' },
  company: { type: String, default: '' },
  location: { type: String, default: '' },
  message: { type: String, default: '' },
  status: status(['pending', 'contacted', 'quoted', 'closed'], 'pending'),
  quotedPrice: { type: Number, default: 0 },          // ₹ per unit offered, optional
  notes: [{ _id: false, text: String, by: String, at: { type: Date, default: Date.now } }],
  deletedAt,
}, opts));

/* ---------- Storefront content ---------- */
export const Banner = mongoose.model('Banner', new Schema({
  status: status(),
  sortOrder: { type: Number, default: 0 },
  product: { type: String, default: '' },  // linked product slug ('' = none)
  eyebrow: { type: String, default: '' },
  kicker: { type: String, default: '' },
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  offerTitle: { type: String, default: '' },
  offerPrice: { type: Number, default: 0 },
  seasonYear: { type: String, default: '' },
  seasonText: { type: String, default: '' },
  primaryText: { type: String, default: '' },
  primaryUrl: { type: String, default: '' },
  secondaryText: { type: String, default: '' },
  secondaryUrl: { type: String, default: '' },
  theme: { type: String, default: '#1f3d2c' },
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  video: { type: String, default: '' },     // uploaded video, or a YouTube / Vimeo / mp4 link
  startsAt: { type: Date, default: null },  // optional schedule
  endsAt: { type: Date, default: null },
  deletedAt,
}, opts));

export const MENU_LOCATIONS = {
  header_main: 'Header (top navbar)',
  footer_shop: 'Footer: Shop column',
  footer_support: 'Footer: Help column',
  footer_sitemap: 'Footer: Prakritik column',
  footer_legal: 'Footer: Legal links (bottom bar)',
};
export const MenuItem = mongoose.model('MenuItem', new Schema({
  location: { type: String, enum: Object.keys(MENU_LOCATIONS), required: true, index: true },
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  sortOrder: { type: Number, default: 0 },
  newTab: { type: Boolean, default: false },
  status: status(),
  deletedAt,
}, opts));

export const CmsPage = mongoose.model('CmsPage', new Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  intro: { type: String, default: '' },
  content: { type: String, default: '' }, // sanitised HTML
  status: status(['active', 'inactive', 'draft'], 'active'),
  sortOrder: { type: Number, default: 0 },
  seo: { type: seoSchema, default: () => ({}) },
  deletedAt,
}, opts));

export const BlogCategory = mongoose.model('BlogCategory', new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '' },
  status: status(),
  sortOrder: { type: Number, default: 0 },
  seo: { type: seoSchema, default: () => ({}) },
  deletedAt,
}, opts));

export const BlogPost = mongoose.model('BlogPost', new Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  excerpt: { type: String, default: '' },
  content: { type: String, default: '' }, // sanitised HTML
  status: status(['draft', 'published', 'archived'], 'draft'),
  publishedAt: { type: Date, default: null, index: true },
  categories: { type: [String], default: [] }, // BlogCategory slugs
  tags: { type: [String], default: [] },
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  author: { type: String, default: '' },
  seo: { type: seoSchema, default: () => ({}) },
  deletedAt,
}, opts));

export const Partner = mongoose.model('Partner', new Schema({
  name: { type: String, required: true, trim: true },
  url: { type: String, default: '' },
  logo: { type: String, default: '' },
  sortOrder: { type: Number, default: 0 },
  status: status(),
  deletedAt,
}, opts));

export const TeamMember = mongoose.model('TeamMember', new Schema({
  name: { type: String, required: true, trim: true },
  role: { type: String, default: '' },
  bio: { type: String, default: '' },
  image: { type: String, default: '' },
  sortOrder: { type: Number, default: 0 },
  status: status(),
  deletedAt,
}, opts));

/* SEO for the storefront's fixed routes (/, /shop, /contact ...). */
export const SeoPage = mongoose.model('SeoPage', new Schema({
  path: { type: String, required: true, unique: true }, // '/', '/shop'
  name: { type: String, required: true },
  seo: { type: seoSchema, default: () => ({}) },
}, opts));

/* ---------- Admin notifications ---------- */
export const Notification = mongoose.model('Notification', new Schema({
  type: { type: String, default: 'info' },   // order | quotation | enquiry | stock | review | info
  title: { type: String, required: true },
  body: { type: String, default: '' },
  link: { type: String, default: '' },        // admin path, e.g. /admin/orders/<id>
  permission: { type: String, default: '' },  // only staff with this permission see it
  readBy: { type: [String], default: [] },    // staff ids who marked it read
}, { timestamps: true }));

/** Add a bell notification (never throws: a failed notification must not break an order). */
export async function notify(n) {
  try { await Notification.create(n); } catch (err) { console.log('[notify]', err.message); }
}
