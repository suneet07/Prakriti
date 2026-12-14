// pages/About/AboutPage.jsx
// -----------------------------------------------------------------------------
// /about: "About Prakritik" on its own page.
//
// Client review 2026-12-14: "focus on your URL ... Prakritik needs a separate
// page altogether". About used to be a #about section half-way down the home
// page (URL /#about). It now lives here with its own address, title and SEO,
// and the navbar / footer link to /about. Old /#about links are redirected
// here (see Home.jsx).
//
// Page, top to bottom:
//   breadcrumb + title + one-line intro
//   About section (story, photos, partners, the sideways "hands" gallery)
//   Impact ("A purchase that makes a difference")
//   call to action: shop / corporate orders
//   footer
// -----------------------------------------------------------------------------
import { Link } from 'react-router-dom';
import About from '../../components/home/About/About.jsx';
import Impact from '../../components/home/Impact/Impact.jsx';
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { useSeo } from '../../hooks/useSeo.js';
import './AboutPage.css';

export default function AboutPage() {
  useSeo({
    title: 'About Prakritik: products with purpose',
    description: 'Prakritik by Sarvpriye Foundation connects women entrepreneurs, artisans and self-help groups with people who value craft, quality and responsible buying.',
  });

  return (
    <>
      <main className="aboutpage">
        <header className="container aboutpage__head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>About Prakritik</li></ol>
          <MaskWords as="h1" className="page-title" text="About Prakritik" />
          <p className="page-lede">An initiative of Sarvpriye Foundation: products with purpose, livelihoods with dignity.</p>
        </header>

        <About />
        <Impact />

        <section className="container aboutpage__cta">
          <h2 className="h-sub">Every purchase supports a maker.</h2>
          <div className="aboutpage__cta-btns">
            <Link className="sbtn sbtn--solid" to="/shop">Shop products</Link>
            <Link className="sbtn sbtn--line" to="/corporate-orders">Corporate orders</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
