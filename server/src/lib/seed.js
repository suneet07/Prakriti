// server/src/lib/seed.js
// -----------------------------------------------------------------------------
// First-start data, run once MongoDB is connected (see index.js). Every step
// only fills in what is MISSING, so restarting never overwrites admin edits.
//   1. System roles (Super Admin, Admin, Order Manager, ...)
//   2. The first Super Admin account, from ADMIN_EMAIL / ADMIN_PASSWORD in .env,
//      only when there are no staff accounts at all
//   3. Categories and products from src/data/products.js, only when the
//      collections are empty (moving the old static catalogue into MongoDB)
// -----------------------------------------------------------------------------
import { config } from '../config.js';
import { SYSTEM_ROLES } from './rbac.js';
import { hashPassword } from './passwords.js';
import { Role } from '../models/Role.js';
import { Staff } from '../models/Staff.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { CATEGORIES, PRODUCTS, FEATURED_IDS } from '../../../src/data/products.js';
import { POLICIES } from '../../../src/data/pages.js';
import { POSTS } from '../../../src/data/journal.js';
import { NAV_LINKS } from '../../../src/data/heroContent.js';
import { FOOTER } from '../../../src/data/homeContent.js';
import { migrateOldSettings } from '../models/Setting.js';
import { CmsPage, BlogPost, BlogCategory, MenuItem, SeoPage } from '../models/content.js';
import { slugify } from '../routes/admin/products.js';

/* The storefront's fixed routes, for Admin > SEO > Page SEO. */
export const FIXED_PAGES = [
  ['/', 'Home'], ['/shop', 'Shop products'], ['/about', 'About Prakritik'], ['/journal', 'Gifting Journal'], ['/corporate-orders', 'Corporate orders'],
  ['/contact', 'Contact us'], ['/faqs', 'FAQs'], ['/track-order', 'Track order'],
  ['/shipping-policy', 'Shipping policy'], ['/returns-refunds', 'Returns & refunds'], ['/privacy-policy', 'Privacy policy'], ['/terms', 'Terms & conditions'],
];

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const bold = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

/* data/pages.js policy sections -> HTML for the CMS editor. */
const policyHtml = (sections) => sections.map((sec) => [
  sec.h ? `<h2>${esc(sec.h)}</h2>` : '',
  ...(sec.p || []).map((t) => `<p>${bold(t)}</p>`),
  sec.list ? `<ul>${sec.list.map((t) => `<li>${bold(t)}</li>`).join('')}</ul>` : '',
].join('')).join('');

/* data/journal.js body blocks -> HTML. */
const postHtml = (body) => body.map((b) => (b.p ? `<p>${bold(b.p)}</p>` : b.h ? `<h2>${esc(b.h)}</h2>` : b.quote ? `<blockquote>${bold(b.quote)}</blockquote>` : b.list ? `<ul>${b.list.map((t) => `<li>${bold(t)}</li>`).join('')}</ul>` : '')).join('');

export async function seed() {
  // 1. Roles: create any system role that does not exist yet. When a new
  //    version of the code adds permissions to a built-in role, give the role
  //    only those NEW ones (seededPermissions remembers what the code gave it
  //    last time), so permissions an admin took away stay taken away.
  for (const r of SYSTEM_ROLES) {
    const existing = await Role.findOne({ key: r.key });
    if (!existing) {
      await Role.create({ ...r, system: true, seededPermissions: r.permissions });
      continue;
    }
    const before = existing.seededPermissions?.length ? existing.seededPermissions : existing.permissions;
    const added = r.permissions.filter((p) => !before.includes(p));
    if (added.length || !existing.seededPermissions?.length) {
      existing.permissions = [...new Set([...existing.permissions, ...added])];
      existing.seededPermissions = r.permissions;
      await existing.save();
    }
  }

  // 2. First Super Admin.
  if ((await Staff.countDocuments()) === 0) {
    if (config.adminSeedEmail && config.adminSeedPassword.length >= 8) {
      await Staff.create({
        name: config.adminSeedName,
        email: config.adminSeedEmail,
        passwordHash: hashPassword(config.adminSeedPassword),
        role: 'super_admin',
      });
      console.log(`[seed] Super Admin created: ${config.adminSeedEmail} (sign in at /admin/login)`);
    } else {
      console.warn('[seed] No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in server/.env and restart.');
    }
  }

  // 3. Catalogue.
  if ((await Category.countDocuments()) === 0) {
    await Category.insertMany(CATEGORIES.map((c, i) => ({ slug: c.slug, name: c.name, sortOrder: i })));
    console.log(`[seed] ${CATEGORIES.length} categories imported from src/data/products.js`);
  }
  if ((await Product.countDocuments()) === 0) {
    await Product.insertMany(
      PRODUCTS.map(({ categoryName, ...p }) => ({ // eslint-disable-line no-unused-vars
        ...p,
        featured: FEATURED_IDS.includes(p.id),
        status: 'active',
      }))
    );
    console.log(`[seed] ${PRODUCTS.length} products imported from src/data/products.js`);
  }

  // 4. Settings from the first admin version -> grouped settings.
  await migrateOldSettings();

  // 5. CMS pages from the policy texts in src/data/pages.js.
  if ((await CmsPage.countDocuments()) === 0) {
    await CmsPage.insertMany(Object.entries(POLICIES).map(([slug, p], i) => ({ slug, title: p.title, intro: p.lede || '', content: policyHtml(p.sections || []), sortOrder: i + 1 })));
    console.log('[seed] policy pages imported into the CMS');
  }

  // 6. Blog posts + categories from src/data/journal.js.
  if ((await BlogPost.countDocuments()) === 0 && (await BlogCategory.countDocuments()) === 0) {
    const cats = [...new Set(POSTS.map((p) => p.category).filter(Boolean))];
    await BlogCategory.insertMany(cats.map((name, i) => ({ name, slug: slugify(name), sortOrder: i + 1 })));
    await BlogPost.insertMany(POSTS.map((p) => ({
      title: p.title, slug: p.slug, excerpt: p.excerpt, content: postHtml(p.body || []), status: 'published', publishedAt: new Date(p.date),
      categories: p.category ? [slugify(p.category)] : [], tags: p.tags || [], image: p.img || '', imageAlt: p.title, author: 'Prakritik',
    })));
    console.log(`[seed] ${POSTS.length} journal posts imported into the blog`);
  }

  // 7. Header and footer menus from the current navbar / footer.
  if ((await MenuItem.countDocuments()) === 0) {
    const fix = (href) => (href === '#top' ? '/' : href.startsWith('#') ? `/${href}` : href);
    const items = NAV_LINKS.map((l, i) => ({ location: 'header_main', title: l.label, url: fix(l.href), sortOrder: i + 1 }));
    const col = (title) => FOOTER.columns.find((c) => c.title === title)?.links || [];
    col('Shop').forEach((l, i) => items.push({ location: 'footer_shop', title: l.label, url: l.href, sortOrder: i + 1 }));
    col('Help').forEach((l, i) => items.push({ location: 'footer_support', title: l.label, url: l.href, sortOrder: i + 1 }));
    col('Prakritik').forEach((l, i) => items.push({ location: 'footer_sitemap', title: l.label, url: l.href, sortOrder: i + 1 }));
    await MenuItem.insertMany(items);
    console.log(`[seed] ${items.length} menu links imported`);
  }

  // 8. An SEO record for each fixed page (filled in from Admin > SEO > Page SEO).
  for (const [path, name] of FIXED_PAGES) await SeoPage.updateOne({ path }, { $setOnInsert: { path, name } }, { upsert: true });
}
