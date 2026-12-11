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

- Catalogue: `src/data/products.js`. Money rules (₹999 free delivery, else ₹79, prices incl. 18% GST):
  `src/lib/pricing.js`. The server imports both files, so it re-prices every order itself.
- Orders, corporate quotes, contact messages and reviews are saved in MongoDB through
  `server/src/routes/` (orders.js, quotes.js, contact.js, reviews.js).
- Payments: Cash on Delivery works out of the box. For online payment add Razorpay **test** keys
  (`rzp_test_...`) to `server/.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; the checkout then
  shows "Pay online". Payments are confirmed only after the server checks Razorpay's signature.
- Order status (placed, confirmed, shipped, delivered) is changed in the database for now; there is no
  admin screen yet.
- Policy and FAQ text in `src/data/pages.js` is a **draft**: have it reviewed before launch.
- Hosting: the app uses real URLs (`/shop`, `/product/...`), so the host must send unknown paths to
  `index.html` (SPA fallback).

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
