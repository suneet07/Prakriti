// pages/Home.jsx
// -----------------------------------------------------------------------------
// Home page, top to bottom (each section lives in its own folder):
//
//   Hero              components/Hero/            banner (plus admin banners if set)
//   Marquee           components/Marquee/         green category ribbon
//   ShopIntro   #shop components/home/ShopIntro/  "Shop our products" + 6 categories
//   Spotlight         components/home/Spotlight/  pinned photo zoom-in
//   Featured #featured components/home/FeaturedProducts/  product cards
//   PromoBlock        admin-managed promo strip (Branding > Home promo block)
//   (About moved to its own page /about on 2026-12-14; /#about redirects there)
//   Partners & Team   admin-managed partners & team (shown when added in /admin)
//   Corporate #corporate components/home/Corporate/  corporate & bulk orders
//   Impact            components/home/Impact/     "A purchase that makes a difference"
//   ReviewsStrip      components/home/ReviewsStrip/ latest real reviews (hidden if none)
//   GoogleReviews     admin-managed Google Places reviews (when enabled)
//   Footer            components/Footer/
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLenis } from '../hooks/useLenis.jsx';
import Hero from '../components/Hero/Hero.jsx';
import Marquee from '../components/Marquee/Marquee.jsx';
import ShopIntro from '../components/home/ShopIntro/ShopIntro.jsx';
import Spotlight from '../components/home/Spotlight/Spotlight.jsx';
import FeaturedProducts from '../components/home/FeaturedProducts/FeaturedProducts.jsx';
import Corporate from '../components/home/Corporate/Corporate.jsx';
import Impact from '../components/home/Impact/Impact.jsx';
import ReviewsStrip from '../components/home/ReviewsStrip/ReviewsStrip.jsx';
import Footer from '../components/Footer/Footer.jsx';
import { useCatalog } from '../context/CatalogContext.jsx'; // categories from the admin panel
import { useSite } from '../context/SiteContext.jsx';
import { api } from '../lib/api.js';

function PromoBlock({ b }) {
  if (!b?.promoShow || !b.promoTitle) return null;
  const href = b.promoButtonLink || '/shop';
  return (
    <section className="container" style={{ margin: '64px auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: b.promoImage ? 'minmax(0, 1.2fr) minmax(0, 1fr)' : '1fr', gap: 28, alignItems: 'center', padding: '36px 40px', borderRadius: 24, background: 'var(--paper-soft, #f4f6ef)', border: '1px solid var(--line, #e4e8de)' }}>
        <div>
          {b.promoLabel && <p className="sec-label" style={{ marginBottom: 10 }}>{b.promoLabel}</p>}
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-h2)', lineHeight: 1.06, margin: '0 0 12px' }}>{b.promoTitle}</h2>
          {b.promoDescription && <p style={{ color: 'var(--muted, #5f6b62)', marginBottom: 20, maxWidth: 520 }}>{b.promoDescription}</p>}
          {b.promoButtonText && (href.startsWith('/') ? <Link className="sbtn sbtn--solid" to={href}>{b.promoButtonText}</Link> : <a className="sbtn sbtn--solid" href={href}>{b.promoButtonText}</a>)}
        </div>
        {b.promoImage && <img src={b.promoImage} alt={b.promoTitle} style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 18 }} />}
      </div>
    </section>
  );
}

function PartnersAndTeam({ partners, team }) {
  if (!partners?.length && !team?.length) return null;
  return (
    <section className="container" style={{ margin: '56px auto' }}>
      {partners?.length > 0 && (
        <div style={{ marginBottom: team?.length ? 48 : 0 }}>
          <p className="sec-label" style={{ marginBottom: 16 }}>Our partners</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
            {partners.map((p) => (
              <a key={p.id} href={p.url || '#'} target={p.url ? '_blank' : undefined} rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderRadius: 14, border: '1px solid var(--line, #e4e8de)', background: '#fff' }}>
                {p.image && <img src={p.image} alt={p.name} style={{ height: 34, width: 'auto', objectFit: 'contain' }} />}
                <span style={{ fontWeight: 600, fontSize: 'var(--fs-label)' }}>{p.name}</span>
              </a>
            ))}
          </div>
        </div>
      )}
      {team?.length > 0 && (
        <div>
          <p className="sec-label" style={{ marginBottom: 16 }}>Meet the team</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 20 }}>
            {team.map((m) => (
              <div key={m.id} style={{ padding: 20, borderRadius: 18, border: '1px solid var(--line, #e4e8de)', background: 'var(--paper-soft, #f4f6ef)' }}>
                {m.image && <img src={m.image} alt={m.name} style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', marginBottom: 12 }} />}
                <h3 style={{ margin: 0, fontSize: 'var(--fs-lede)' }}>{m.name}</h3>
                {m.title && <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--muted, #5f6b62)', margin: '2px 0 8px' }}>{m.title}</p>}
                {m.description && <p style={{ fontSize: 'var(--fs-label)', margin: 0 }}>{m.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function GoogleReviewsSection() {
  const { site } = useSite();
  const [data, setData] = useState(null);
  const enabled = site?.settings?.googleReviews?.enabled;

  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    api('/site/google-reviews').then((d) => live && setData(d)).catch(() => {});
    return () => { live = false; };
  }, [enabled]);

  if (!enabled || !data?.reviews?.length) return null;
  return (
    <section className="container" style={{ margin: '64px auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <p className="sec-label">{data.rating ? `${data.rating} ★ on Google (${data.total} reviews)` : 'Google reviews'}</p>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-h2)', margin: '6px 0 0' }}>{data.title || 'What our customers say'}</h2>
          {data.subtitle && <p style={{ color: 'var(--muted, #5f6b62)', marginTop: 4 }}>{data.subtitle}</p>}
        </div>
        {data.reviewLink && <a className="sbtn sbtn--line" href={data.reviewLink} target="_blank" rel="noreferrer">Write a review</a>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
        {data.reviews.map((r, i) => (
          <article key={i} style={{ padding: 20, borderRadius: 18, border: '1px solid var(--line, #e4e8de)', background: '#fff' }}>
            <div style={{ color: '#d49b2a', marginBottom: 6 }}>{'★'.repeat(Math.round(r.rating || 5))}</div>
            <p style={{ fontSize: 'var(--fs-label)', marginBottom: 12 }}>{r.text}</p>
            <p style={{ fontSize: 'var(--fs-caption)', color: 'var(--muted, #5f6b62)', margin: 0 }}><b>{r.author}</b>{r.when ? ` · ${r.when}` : ''}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const { categories: CATEGORIES } = useCatalog();
  const { site } = useSite();
  const { hash } = useLocation();
  const lenis = useLenis();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hash) return undefined;
    // Old links to the about section now go to the About page.
    if (hash === '#about') { navigate('/about', { replace: true }); return undefined; }
    // Small delay so the hero has laid out before we measure the target.
    const t = setTimeout(() => {
      const target = document.querySelector(hash);
      if (!target) return;
      if (lenis) lenis.scrollTo(target, { offset: -96 }) // -96: clear the sticky navbar (76px) + 20px;
      else target.scrollIntoView({ behavior: 'smooth' });
    }, 150);
    return () => clearTimeout(t);
  }, [hash, lenis]);

  return (
    <>
      <main>
        <Hero />
        {/* Green strip of the six categories, reacts to scroll speed. */}
        <Marquee items={CATEGORIES.map((c) => c.name)} />

        {/* 1. Shop our products: opener, categories, zoom moment, cards */}
        <ShopIntro />
        <Spotlight />
        <FeaturedProducts />

        {/* Optional admin-managed promo block */}
        <PromoBlock b={site?.settings?.branding} />

        {/* Optional admin-managed partners & team */}
        <PartnersAndTeam partners={site?.partners} team={site?.team} />

        {/* 3. Corporate & bulk orders */}
        <Corporate />

        {/* 4. A purchase that makes a difference */}
        <Impact />

        {/* Real customer reviews (hidden until there are some) */}
        <ReviewsStrip />

        {/* Optional Google Places reviews */}
        <GoogleReviewsSection />
      </main>
      <Footer />
    </>
  );
}
