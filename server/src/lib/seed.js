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

export async function seed() {
  // 1. Roles: create any system role that does not exist yet.
  for (const r of SYSTEM_ROLES) {
    await Role.updateOne({ key: r.key }, { $setOnInsert: { ...r, system: true } }, { upsert: true });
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
}
