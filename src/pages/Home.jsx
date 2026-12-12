// pages/Home.jsx
// -----------------------------------------------------------------------------
// Home page, top to bottom (each section lives in its own folder):
//
//   Hero              components/Hero/            banner (unchanged)
//   Marquee           components/Marquee/         green category ribbon
//   ShopIntro   #shop components/home/ShopIntro/  "Shop our products" + 6 categories
//   Spotlight         components/home/Spotlight/  pinned photo zoom-in
//   Featured #featured components/home/FeaturedProducts/  product cards
//   About      #about components/home/About/      about + sideways artisan gallery
//   Corporate #corporate components/home/Corporate/  corporate & bulk orders
//   Impact            components/home/Impact/     "A purchase that makes a difference"
//   ReviewsStrip      components/home/ReviewsStrip/ latest real reviews (hidden if none)
//   Footer            components/Footer/
//
// All copy / product data / photo paths: src/data/homeContent.js
//
// If we arrive with a #hash (e.g. "Shop Products" clicked on /login sends us
// to "/#shop"), smooth-scroll to that section once the page has rendered.
// -----------------------------------------------------------------------------
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLenis } from '../hooks/useLenis.jsx';
import Hero from '../components/Hero/Hero.jsx';
import Marquee from '../components/Marquee/Marquee.jsx';
import ShopIntro from '../components/home/ShopIntro/ShopIntro.jsx';
import Spotlight from '../components/home/Spotlight/Spotlight.jsx';
import FeaturedProducts from '../components/home/FeaturedProducts/FeaturedProducts.jsx';
import About from '../components/home/About/About.jsx';
import Corporate from '../components/home/Corporate/Corporate.jsx';
import Impact from '../components/home/Impact/Impact.jsx';
import ReviewsStrip from '../components/home/ReviewsStrip/ReviewsStrip.jsx';
import Footer from '../components/Footer/Footer.jsx';
import { useCatalog } from '../context/CatalogContext.jsx'; // categories from the admin panel

export default function Home() {
  const { categories: CATEGORIES } = useCatalog();
  const { hash } = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (!hash) return undefined;
    // Small delay so the hero has laid out before we measure the target.
    const t = setTimeout(() => {
      const target = document.querySelector(hash);
      if (!target) return;
      if (lenis) lenis.scrollTo(target, { offset: -20 });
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

        {/* 2. About Prakritik */}
        <About />

        {/* 3. Corporate & bulk orders */}
        <Corporate />

        {/* 4. A purchase that makes a difference */}
        <Impact />

        {/* Real customer reviews (hidden until there are some) */}
        <ReviewsStrip />
      </main>
      <Footer />
    </>
  );
}
