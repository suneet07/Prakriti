# Prakritik client: home page

React (Vite) frontend for the Prakritik storefront, the "R" of the MERN stack.
The **home page** is complete (navbar, hero, category marquee, shop, featured products,
about, corporate orders, impact CTA, footer), a **/login** page with working
**Google sign-in**, and a small Express + MongoDB backend in `/server`.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build into /dist
```

## Where things live

| File | What it does |
| --- | --- |
| `src/styles/tokens.css` | All colours, fonts, spacing. Change the look here. |
| `src/data/heroContent.js` | All copy, nav links and the 6 categories. Edit text here. |
| `src/hooks/useLenis.jsx` | Lenis smooth scroll (one instance for the app) + `useLenis()` / `useLenisScroll()` hooks. |
| `src/components/Navbar/` | Sticky nav, category dropdown, hides on scroll-down, mobile menu. |
| `src/components/Logo/` | **Logo placeholder**: swap in the real logo file here. |
| `src/components/Hero/` | Headline, ruled tile grid, CTAs, rotating badge. |
| `src/components/Marquee/` | Green category ribbon; speeds up / reverses with scroll. |
| `src/data/homeContent.js` | All copy, **products (name, price, colours/sizes, stock)** and photo paths for the sections below the hero. |
| `src/components/home/ShopIntro/` | "Shop our products" statement + 6 category rows with a cursor-following photo preview. |
| `src/components/home/Spotlight/` | Pinned "zoom-in": a small framed photo grows to full screen on scroll. |
| `src/components/home/FeaturedProducts/` | Product cards (3D tilt, swatches/sizes, Add to Cart, Buy Now, out of stock) + View all. |
| `src/components/home/About/` | About Prakritik (sticky title, scroll-filled text) + sideways "hands behind" gallery. |
| `src/components/home/Corporate/` | Corporate & bulk orders panel, auto-cycling offerings, quote CTA. |
| `src/components/home/Impact/` | "A purchase that makes a difference" with photo-filled headline. |
| `src/components/Footer/` | Footer with giant wordmark. |
| `src/components/shared/motionKit.jsx` | Reusable animations: MaskWords, ScrubWords, Reveal, WipeImage, Magnetic. |
| `src/context/CartContext.jsx` | Front-end cart; navbar badge counts items. Swap for the cart API later. |

## Google sign-in

How it works: the login button opens Google's popup, Google hands the browser a one-time
code, the browser posts it to `/api/auth/google`, and the server swaps it for the verified
profile, saves the user in MongoDB and sets an httpOnly session cookie (`prk_session`, 7 days).
The client secret only ever lives on the server.

1. **Google Cloud Console** > APIs & Services > Credentials > Create credentials > OAuth client ID.
   (First time: fill in the OAuth consent screen, External, and add yourself as a test user.)
   - Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:5173` (add the live domain later)
   - Redirect URIs: none needed (popup flow)
2. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` (the client ID only).
3. `server/.env` already exists with `MONGO_URI` (Docker) and a random `JWT_SECRET`:
   add the same client ID and the client secret there.
   MongoDB runs in Docker: `docker compose up -d` (see `docker-compose.yml`; data lives in a named volume).
4. Run both:

```bash
cd server && npm install && npm run dev   # API on http://localhost:5000
npm run dev                               # site on http://localhost:5173 (proxies /api)
```

Without a client ID the button still shows, and explains that sign-in isn't set up yet.
API: `POST /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/health`.

## Store (shop, checkout, orders)

Pages: `/shop`, `/product/:slug`, `/checkout`, `/order/:number`, `/track-order`,
`/account/orders`, `/corporate-orders`, `/contact`, `/faqs`, policy pages, `/journal`.

- Catalogue: lives in MongoDB (`products`, `categories`). On first start the server copies
  `src/data/products.js` into Mongo; after that edit products in the admin panel. The store reads
  `GET /api/catalog` and falls back to the static file if the API is down. Money rules (₹999 free delivery, else ₹79, prices incl. 18% GST):
  `src/lib/pricing.js`. The server imports both files, so it re-prices every order itself.
- Orders, corporate quotes, contact messages and reviews are saved in MongoDB through
  `server/src/routes/` (orders.js, quotes.js, contact.js, reviews.js).
- Payments: Cash on Delivery works out of the box. For online payment add Razorpay **test** keys
  (`rzp_test_...`) to `server/.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; the checkout then
  shows "Pay online". Payments are confirmed only after the server checks Razorpay's signature.
- Order status (placed, confirmed, packed, shipped, delivered) is changed in the admin panel.
- Policy and FAQ text in `src/data/pages.js` is a **draft**: have it reviewed before launch.
- Hosting: the app uses real URLs (`/shop`, `/product/...`), so the host must send unknown paths to
  `index.html` (SPA fallback).

## Admin panel (`/admin`)

Staff sign in at `/admin/login`. Login is **session based** (not JWT): the server keeps the session in
MongoDB (`admin_sessions`) and the browser only holds an httpOnly cookie, `prk_admin.sid`.
Every screen talks to `/api/admin/*` with AJAX (fetch) calls, no page reloads.

**First login.** Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in `server/.env` before the first
start. If there are no staff yet, the server creates that person as **Super Admin**. Change the password
from the profile menu afterwards; the env values are not used again.

**Roles (RBAC).** Permissions are `module.action` (for example `orders.update_status`,
`payments.refund`). Built-in roles: Super Admin (everything, locked), Admin, Order Manager, Catalogue
Manager, Support, Viewer. Make your own under *Roles & permissions*. The server checks the permission on
every call (`server/src/middleware/adminSession.js`), the UI only hides what you can't use.

**Screens.** Dashboard, Orders (status, notes, address, refunds, Shiprocket, printable GST invoice,
CSV export), Products (inline price/stock edit, photos upload, recycle bin), Categories, Customers,
Enquiries (contact + corporate quotes), Reviews (hide/show), Reports, Staff, Roles, Settings, Activity log.

**Security.** Sessions expire after `ADMIN_SESSION_HOURS` (default 8) without activity, "keep me signed
in" makes it 7 days. 5 wrong passwords lock the account for 15 minutes. Changing data needs the
`X-Requested-With: XMLHttpRequest` header (blocks cross-site form posts). Set your own `SESSION_SECRET`.

**Razorpay.** Put test keys in `server/.env`. Admin can see the live payment from Razorpay and refund
(full or part). For the webhook, add `https://<your-domain>/api/webhooks/razorpay` in the Razorpay
dashboard with events `payment.captured`, `payment.failed`, `refund.processed`, and copy its secret
to `RAZORPAY_WEBHOOK_SECRET`.

**Shiprocket.** Without `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` the panel runs in **mock mode**
(fake AWB, label, tracking) so the flow can be tried. With an API user from Shiprocket
(Settings > API > Create an API user) it creates real shipments: create order, pick courier / AWB,
schedule pickup, label, manifest, tracking, cancel. `SHIPROCKET_PICKUP_LOCATION` must match the pickup
address name in Shiprocket. Tracking webhook: `/api/webhooks/shiprocket` with header token
`SHIPROCKET_WEBHOOK_TOKEN`.

**Uploads.** Product photos go to `server/uploads` (Docker: the `prakritik-uploads` volume) and are
served at `/uploads/...`.

## Swapping placeholders

- **Logo:** put `logo.svg` in `/public` and follow the comment at the top of `Logo.jsx`.
- **Photos:** everything in `/public/images` is a free Unsplash placeholder with a descriptive name
  (`product-jute-tote.jpg`, `artisan-spinning.jpg`...). Drop a real photo in with the same name,
  or change the path in `src/data/homeContent.js`. Frames crop with `object-fit: cover`.
- **Products:** `src/data/products.js` holds the real catalogue (36 products, 9 categories) copied from the old store
  (lovesmaking.com, Dec 2026). Photos live in `public/images/products/<slug>.jpg`: most are stand-ins, so
  replace each with the real product photo under the same name.

## Libraries

- `lenis`: smooth scrolling
- `@react-oauth/google`: Google sign-in popup (server: express, mongoose, google-auth-library, jsonwebtoken)
- `motion` (Framer Motion): reveal, parallax and scroll-linked animation
- `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/hanken-grotesk`: self-hosted fonts

All motion switches off when the visitor's OS has "reduce motion" turned on.

---

## Admin Dashboard (`/admin`)

Session-based (`express-session` + `connect-mongo`, httpOnly cookie `prk_admin.sid`) admin panel styled in the storefront's light paper/sage theme (with dark mode toggle), full RBAC, AJAX writes (`X-Requested-With: XMLHttpRequest`), Razorpay payments/refunds, and Shiprocket shipping.

### Sections
- **Dashboard**: KPI strip with sparklines, revenue chart (7/30/90 days), order pipeline, payment split, recent orders, best sellers, low stock, inbox.
- **Orders & Sales**: Orders list + detail (pipeline status, Razorpay live details & refunds, Shiprocket courier rates / AWB / pickup / label / manifest / tracking, GST tax invoice with CGST+SGST / IGST, internal notes), RFQ Quotations.
- **Catalog & Inventory**: Products (inline price/stock/live edits, full editor with rich description, GST slabs, specs, custom options, FAQs, attributes, SEO panel, RFQ product type, Excel export/template/import), Categories (with image & SEO), Attributes & Variations.
- **Marketing & SEO**: Coupons & Discounts, Customer Reviews, Google Reviews widget, SEO Engine (score + issue audit), Website Health scanner, Fixed-Page SEO, SEO Settings & code injection, Corporate & Contact Enquiries.
- **Storefront & Content**: Home Banners, Branding & Logos (+ Home Promo block), Menus (header & footer), Header & Footer Content, Social & Contact, CMS / Policy Pages, Blog Posts & Categories, Partners, Team Members.
- **Reports & System**: Reports & Analytics, General / Currency / GST / Payment / Shipping / Credentials & SMTP Settings, Notifications, Staff, Roles & Permissions (RBAC), Activity Log, Recycle Bin (soft delete + restore / Super Admin purge).

### RBAC Permissions
Permissions follow `module.action` (`server/src/lib/rbac.js`) across: `dashboard`, `orders`, `payments`, `shipping`, `products`, `categories`, `attributes`, `quotations`, `customers`, `coupons`, `reviews`, `google_reviews`, `enquiries`, `seo`, `content`, `blog`, `reports`, `settings`, `credentials`, `staff`, `roles`, `activity`, `notifications`, `trash`. Built-in roles: `super_admin`, `manager`, `fulfillment`, `content_editor`, `support`.

### Product Excel Import / Export
- **Export**: `GET /api/admin/products/export.xlsx` downloads the full catalogue.
- **Template**: `GET /api/admin/products/template.xlsx` downloads an empty sheet with an example row and column guide.
- **Import**: `POST /api/admin/products/import` (multipart `file`) matches existing rows by `SKU` (then `Slug`) to update, or creates new rows as drafts. Columns: `SKU`, `Name`, `Slug`, `Category slug`, `Price`, `MRP`, `Stock`, `Low stock at`, `GST %`, `Weight kg`, `Status`, `Type (sell/quotation)`, `Featured (yes/no)`, `Short description`, `Image URL`, `Tags`, `SEO title`, `SEO description`.
