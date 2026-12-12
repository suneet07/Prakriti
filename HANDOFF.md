# HANDOFF: Admin panel v2 (branch `claude/project-thread-w3quck`, PR #2)

Goal from the senior: admin dashboard with RBAC, session login (not JWT), Razorpay,
Shiprocket, AJAX. Must have **every section of the demo panel**
(prakritik.sarvpriyefoundation.org.in/panel) and look like **our storefront**
(white base, subtle green tint, not a dark green "AI dashboard").

Status at hand-off (2026-12-12): backend for every section is done and curl-tested.
New theme + new sidebar + 31 admin screens build and render with **no runtime errors**
(Playwright smoke test of every route). Remaining work is listed below as a checklist.

---

## 1. How to run

```bash
# Mongo (Docker)
docker start prakritik-mongo        # or: docker run -d --name prakritik-mongo -p 27017:27017 mongo:7

# API (port 5000)
cd server && npm install && npm run dev      # needs server/.env (copy server/.env.example)

# Store + admin (port 5173, proxies /api and /uploads to :5000)
npm install && npm run dev
```

- Admin: http://localhost:5173/admin/login. The first Super Admin is created from
  `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env` on first start.
- On start the server seeds: roles, products (from `src/data/products.js`), CMS pages
  (from the policy pages), blog posts (from `src/data/journal.js`), menus (from the nav +
  footer data), SEO rows for fixed pages, and migrates old v1 settings.
- Build check: `npx vite build` (must stay green).
- Never commit `server/.env`. Razorpay / Shiprocket keys are still pending from the
  client; Shiprocket runs in **mock mode** when no API user is set.

---

## 2. Conventions (please keep them)

- **Comments everywhere.** Every file starts with a header block saying what it is,
  its routes / endpoints, and how it fits. The user reviews code by reading comments.
- **Commits:** author `Suneet <suneet07@users.noreply.github.com>`, **no AI
  co-author trailer**. Push only to `claude/project-thread-w3quck` (PR #2).
- **AJAX:** all admin data goes through `src/admin/lib/adminApi.js`
  (`adminApi(path, { method, body })`). It sends the session cookie and
  `X-Requested-With: XMLHttpRequest` (server rejects writes without it), throws
  `Error` with `.details` = `{ field: message }` for form errors.
  Lists use `useApi(path)` from `src/admin/hooks/useApi.js` (`data, loading, error, reload, setData`).
- **Sessions:** `express-session` + `connect-mongo`, cookie `prk_admin.sid`
  (`server/src/middleware/adminSession.js`). No JWT in the admin.
- **RBAC:** permission keys are `module.action`, defined in `server/src/lib/rbac.js`.
  Server routes use `can('coupons.manage')`; React uses `useAdminAuth().can('...')`
  and `<Need perm>` in `AdminApp.jsx`. New modules added in v2: `attributes`,
  `quotations`, `coupons`, `seo`, `content`, `blog`, `google_reviews`,
  `credentials`, `notifications`, `trash` (view / manage / restore / purge).
  New system role `content_editor`. Seed only ADDS new permissions to existing
  system roles (`seededPermissions` in `models/Role.js`).
- **Soft delete:** content models have `deletedAt`; DELETE moves to the Recycle Bin
  (`/api/admin/trash`). Purge needs `trash.purge` (Super Admin only).
- **Theme tokens:** `src/admin/admin.css` top block. Light: `--a-bg #fff`,
  `--a-tint #f4f6ef` (sidebar, capsules, = store `--paper-soft`), `--a-sage #e3eadb`,
  `--a-brand #1f3d2c` (forest, only for primary buttons / active item text),
  `--a-turmeric` for counts, `--a-maroon` for danger/bell. Dark mode swaps the same
  variables under `html[data-adm-theme='dark']`. Fonts: Bricolage Grotesque
  (`font-variation-settings: 'opsz' 96` for big headings) + Hanken Grotesk.
  Rules: hairline borders (`--a-line`), radius 20, **no shadows on cards, no gradients**,
  pill buttons, ruled KPI strip (`.a-kpis` = one tile split by 1px lines),
  page header = small ruled label (`.a-label`, menu group) + big display title.
  Class prefixes: `adm-` layout, `a-` components. Portals (modals/toasts) use `.adm-portal`.

---

## 3. Where things are

### Server (`server/src`)
| Area | File |
|---|---|
| Admin routes mount | `routes/admin/index.js` |
| Generic CRUD factory (list/get/create/patch/soft delete/reorder) | `lib/crud.js` |
| Coupons, attributes, RFQ quotations, banners, menus, CMS pages, blog, partners, team | `routes/admin/sections.js`, models in `models/content.js` |
| SEO engine / health scan / fixed pages | `routes/admin/seo.js`, shared rules `src/lib/seo.js` |
| Settings (grouped) + encrypted API keys + connection tests | `routes/admin/settings.js`, `models/Setting.js` (`SETTING_DEFAULTS` = whitelist), `models/Secret.js`, `lib/runtimeConfig.js` |
| Uploads (image 4 MB / icon 1 MB / video 50 MB) | `routes/admin/uploads.js` → `/uploads/...` |
| Recycle bin, notifications | `routes/admin/trash.js`, `routes/admin/notifications.js` |
| Products: Excel export/template/import, new fields | `routes/admin/products.js` |
| Public store API: `/api/site` bundle, CMS page, blog, coupon check, RFQ submit, Google reviews; `/robots.txt`, `/sitemap.xml` | `routes/site.js` |
| Pricing rules (GST incl/excl, shipping, express, COD fee/limit, coupons) shared client+server | `src/lib/pricing.js`, `lib/coupons.js` |
| Emails (log or SMTP) | `lib/mailer.js` |

### Admin React (`src/admin`)
| What | File |
|---|---|
| Routes for every section | `AdminApp.jsx` |
| Menu (groups like the demo) + active logic | `components/nav.js` |
| Shell: sidebar with fold + "Find a page", bell, theme, profile | `components/Layout.jsx` |
| UI kit (Button, Card, PageHead, Modal, Tabs, toasts…) | `components/ui.jsx` |
| Schema-driven fields, Upload, RichText, Tags, Rows repeater, SeoPanel | `components/form.jsx` |
| Generic list + modal editor | `components/ResourcePage.jsx` |
| Coupons, Attributes, Banners, Menus, Partners, Team, Blog categories, Blog/CMS lists | `pages/Sections.jsx` |
| Blog post + CMS page full editors | `pages/Editors.jsx` |
| RFQ quotations | `pages/Quotations.jsx` |
| All settings pages (general, currency, GST, payments, shipping, credentials, branding, header/footer, social, SEO settings, Google reviews) | `pages/Settings.jsx` |
| SEO engine / health / pages | `pages/Seo.jsx` |
| Recycle bin, notifications | `pages/System.jsx` |

---

## 4. Remaining work (checklist)

### A. CSS for the new components (highest priority: screens work but some look unstyled)
Add to the end of `src/admin/admin.css`, using the tokens above. Classes used but not yet styled:
- [ ] Forms: `.a-fgrid` (CSS grid, `grid-template-columns: repeat(var(--cols), minmax(0,1fr))`, gap 14px), `.a-span-1..4` inside it (`.a-span-N { grid-column: span N }` but clamp to `--cols`), `.a-fgrid__head` (sub-heading row spanning all columns, h4 + p), `.a-req`, `.a-field--toggle`, `.a-mb` (margin-bottom 14px), `.a-input--code` (monospace), `.a-color` (swatch input + text input in a row).
- [ ] `.a-upload` (preview 88px tile with sage bg + side column), `.a-upload--video` preview 16:9.
- [ ] `.a-rte` editor: `.a-rte__bar` toolbar of icon buttons, `.a-rte__mode.is-on`, `.a-rte__area` (bordered, padding, min-height), `.a-rte__src`, and `.a-prose` (h2/h3/p/ul/ol/blockquote/img spacing).
- [ ] `.a-tags` (input-like box with `.a-tag` pills + remove button), `.a-rows` / `.a-rows__row` (grid of `--cols` cells + `.a-rows__tools`), `.a-rows__label`.
- [ ] SEO: `.a-seo__top` (serp preview + score side by side), `.a-score` with `.a-score__ring` (conic-gradient ring from `--p`, colours by `--good/ok/poor`), check list `is-ok/is-bad`; `.a-seo__more`; `.a-seohero` + `.a-seohero__main`; `.a-ring--lg/--good/--ok/--poor`; `.a-issues` rows (button rows with count on the right, `.a-issues__row`); `.a-linklist`.
- [ ] Settings: `.a-secrets`, `.a-secret`, `.a-secret__head`, `.a-test` (button + result line).
- [ ] Lists: `.a-codechip` (mono pill), `.a-chips` / `.a-chip` (with colour dot `i`), `.a-swatch` (20px circle), `.a-cellthumb` (40px rounded img), `.a-clip` (one-line ellipsis, max-width 320px), `.a-toolbar__count` (margin-left auto).
- [ ] Editors: `.a-editor__title` (borderless huge display input), `.a-editor__slug` (muted host + inline input), `.a-editor__side` (sticky top 80px), `.a-checklist`.
- [ ] RFQ: `.a-notes` (list with hairlines), `.a-quote` (tinted block with message).
- [ ] Google reviews preview `.a-greviews`; notifications `.a-feed li.is-unread` (turmeric dot / tint).
- [ ] Responsive: `.a-fgrid` to 1 column under 640px; `.a-kpis` already handled.

### B. Screens still on the v1 look or missing fields
- [ ] **Login** (`pages/Login.jsx`): CSS for the new look is ready (`.a-login__art` tinted tile, `.a-login__brand` with `Sprout` from `components/Layout.jsx`, `.a-login__quote p` big line with `<em>` in moss, `.a-login__tiles` with two `.a-login__tile` holding `FoldedTextiles` / `CoiledBasket` from `src/components/art/CraftArt.jsx`). JSX still uses the old `a-login__weave` markup: update it.
- [ ] **Dashboard** greeting: optional inline capsule `.a-hello__cap` holding a small CraftArt svg inside the h1 (CSS ready). KPI icons are hidden by CSS; can remove `icon` props.
- [ ] **Product form** (`pages/ProductForm.jsx`): add the new backend fields: `productType` (sell | quotation), rich `description` (use `RichText`), `gstRate` slab select (0,3,5,12,18,28,40), `imageAlt`, `assemblyRequired`, `warrantyMonths`, `care`, `shippingInfo`, `extraInfoTitle` + `extraInfo`, `specs` rows {field,value,notes}, `customOptions` rows {category,choices,appliesTo}, `faqs` rows {q,a}, `attributes` [{attribute, values}] picked from `/api/admin/attributes`, and replace the old SERP box with `<SeoPanel value={seo} ...>`. Use `FormGrid` / `Rows` from `components/form.jsx`.
- [ ] **Products list** (`pages/Products.jsx`): read `type` from the URL (`?type=quotation` = RFQ products menu item) and pass it to `/products`; add Excel buttons: Export (`GET /products/export.xlsx`), Template (`GET /products/template.xlsx`), Import (`POST /products/import`, multipart field `file`, shows `{created, updated, skipped}`). `downloadCsv()` in adminApi works for any file download.
- [ ] **Categories** (`pages/Categories.jsx`): add `image` (Upload) and `seo` (SeoPanel).
- [ ] **Order detail** invoice/totals: show `discount` + `coupon.code`, `codFee`, `shippingMethod`, and tax as CGST+SGST (same state as `tax.state`) or IGST, label from `taxMode` (inclusive / exclusive).
- [ ] Reviews / Enquiries / Staff / Roles / Reports / Activity pages: work, only restyled through CSS; check they look right.

### C. Storefront wiring (backend ready, store not using it yet)
- [ ] Site context: load `GET /api/site` (settings bundle, menus, banners, promo, contact, SEO defaults) and `GET /api/config` (`rules`, payment flags, `googleClientId`) once in the store.
- [ ] Cart drawer + checkout totals: `totalsFor(lines, rules, { discount, method, cod })` from `src/lib/pricing.js`.
- [ ] Checkout: coupon box (`POST /api/site/coupon {code, subtotal, email, phone}`), express delivery option, COD fee / COD limit message; send `coupon` and `shippingMethod` with `POST /api/orders`.
- [ ] `useSeo` hook: title (+ `titleSuffix`), meta description, canonical, robots, OG/Twitter, JSON-LD (`customSchema`, Organization), plus `headCode/bodyCode/footerCode` injection.
- [ ] Navbar / Footer / announcement bar / footer texts / social + contact from `/api/site` with the current static data as fallback.
- [ ] Home hero slides from banners; home promo block; Google reviews section (`GET /api/site/google-reviews`); partners/team on About.
- [ ] CMS: route `/pages/:slug` (`GET /api/site/pages/:slug`) and let policy routes use the CMS copy when it exists.
- [ ] Journal list/post from `GET /api/site/blog` and `/api/site/blog/:slug` (render HTML content).
- [ ] Product page: render rich description, specs, FAQs, care, warranty; for `productType: 'quotation'` hide Add to cart and show an RFQ form (`POST /api/site/quotation`).

### D. Deploy / docs
- [ ] `nginx.conf`: `client_max_body_size 55m` for `/api/admin/uploads`; proxy `/robots.txt`, `/sitemap.xml` and `/uploads/` to the API.
- [ ] `vite.config.js`: proxy `/robots.txt` and `/sitemap.xml` to :5000 in dev.
- [ ] `server/.env.example`: add `SECRETS_KEY`, `DELHIVERY_TOKEN`, `DELHIVERY_WEBHOOK_TOKEN`, `STRIPE_*`, `PHONEPE_*`, `SMTP_PASSWORD`, `GOOGLE_PLACES_KEY`, `PAGESPEED_KEY` (all optional; keys can also be saved in Settings › Credentials).
- [ ] README: new sections, permissions, Excel import format.

### E. Testing before merge
- [ ] Desktop + mobile (375px) + dark mode screenshots of every admin route.
- [ ] Create / edit / delete / restore for each section; role without a permission sees "No access".
- [ ] Coupon flow end to end (already passes via curl: DIWALI10, min order, max uses).
- [ ] Razorpay test keys + Shiprocket API user once the client shares them.

---

## 5. Already verified (curl, this session)
- All new admin GET endpoints, `/api/site`, `/robots.txt`, `/sitemap.xml`, `/api/config`.
- Coupon create/validate/redeem, COD order with coupon totals (subtotal 4398 − 150, GST 455 incl., total 4248).
- RFQ submit → `RFQ-…` number + notification; Excel export (13 KB) and re-import (36 updated).
- Playwright: all 31 admin routes render their heading, zero page errors.
