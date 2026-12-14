// pages/About/AboutPage.jsx
// -----------------------------------------------------------------------------
// /about: "About Prakritik" on its own page.
//
// Client review 2026-12-14: About must be its own page (was #about on home).
// Second round, same day: the first version re-used the home page sections
// (pinned sideways gallery + pinned "impact" animation), which left screens of
// empty white space while scrolling. The client "hates white space", so this
// page is now its own dense, static layout. No pinned / scroll-jacked sections.
//
// Page, top to bottom:
//   1. Intro       : two columns. Left: breadcrumb, title, story, partner chips,
//                    buttons. Right: 3-photo mosaic.
//   2. Who we work with : 4 ruled cells (women-led enterprises, SHGs, ...)
//   3. What we do  : 3 short cards (market access, livelihoods, responsible buying)
//   4. Crafts      : tight bento grid of the 7 craft photos with captions
//   5. Impact band : forest-green strip "A purchase that makes a difference" + CTA
//   footer
//
// All wording comes from homeContent.js (ABOUT / IMPACT) or is a plain
// paraphrase of it, so nothing here invents facts or numbers.
// -----------------------------------------------------------------------------
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { ABOUT, IMPACT } from '../../data/homeContent.js';
import { useSeo } from '../../hooks/useSeo.js';
import './AboutPage.css';

// 2. Who the platform works with. Names come from ABOUT.partners; the one-line
//    notes paraphrase the brief.
const PARTNER_NOTES = {
  'Women-led enterprises': 'Small businesses run by women, from home kitchens to studios.',
  'Self-Help Groups': 'Village collectives that make, pack and sell together.',
  Artisans: 'Weavers, potters and makers keeping traditional skills alive.',
  'Community producers': 'Local groups growing and preparing natural products.',
};

// 3. What Prakritik does (paraphrased from ABOUT.paragraphs).
const PILLARS = [
  { n: '01', title: 'Market access', text: 'We bring products from women-led enterprises and producer groups to customers across India, online and through corporate orders.' },
  { n: '02', title: 'Sustainable livelihoods', text: 'Fair, steady demand helps makers earn with dignity and keep their skills in their communities.' },
  { n: '03', title: 'Responsible buying', text: 'Every product is made by hand, in small batches, by people you can trace. Quality you can feel good about.' },
];

export default function AboutPage() {
  useSeo({
    title: 'About Prakritik: products with purpose',
    description: 'Prakritik by Sarvpriye Foundation connects women entrepreneurs, artisans and self-help groups with people who value craft, quality and responsible buying.',
  });

  // Mosaic photos for the intro (different from the craft grid below, so no photo repeats).
  const [m1, m2, m3] = [
    { src: '/images/pottery-painter.jpg', pos: '50% 40%' },
    { src: '/images/textile-blankets.jpg', pos: '50% 50%' },
    { src: '/images/baskets-wall.jpg', pos: '50% 50%' },
  ];

  return (
    <>
      <main className="aboutpage">
        {/* 1. Intro ---------------------------------------------------------- */}
        <section className="container ab-intro">
          <div className="ab-intro__text">
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li>About Prakritik</li></ol>
            <p className="ab-eyebrow">An initiative of Sarvpriye Foundation</p>
            <MaskWords as="h1" className="ab-title" text={ABOUT.title[0]} />
            <p className="ab-title ab-title--soft">{ABOUT.title[1]}</p>
            {ABOUT.paragraphs.map((p) => <p key={p} className="ab-body">{p}</p>)}
            <p className="ab-body ab-body--strong">{ABOUT.closing}</p>
            <div className="ab-intro__btns">
              <Link className="sbtn sbtn--solid" to="/shop">Shop products</Link>
              <Link className="sbtn sbtn--line" to="/corporate-orders">Corporate orders</Link>
            </div>
          </div>

          {/* Mosaic: one tall photo + two stacked. Fixed heights, no gaps to fill. */}
          <div className="ab-mosaic" aria-hidden="true">
            <img className="ab-mosaic__a" src={m1.src} alt="" style={{ objectPosition: m1.pos }} />
            <img className="ab-mosaic__b" src={m2.src} alt="" style={{ objectPosition: m2.pos }} />
            <img className="ab-mosaic__c" src={m3.src} alt="" style={{ objectPosition: m3.pos }} />
          </div>
        </section>

        {/* 2. Who we work with -------------------------------------------- */}
        <section className="container ab-block" aria-labelledby="ab-who">
          <h2 id="ab-who" className="ab-h2">Who we work with</h2>
          <ul className="ab-partners">
            {ABOUT.partners.map((name) => (
              <li key={name}>
                <strong>{name}</strong>
                <span>{PARTNER_NOTES[name]}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. What we do --------------------------------------------------- */}
        <section className="container ab-block" aria-labelledby="ab-what">
          <h2 id="ab-what" className="ab-h2">What we do</h2>
          <div className="ab-pillars">
            {PILLARS.map((p) => (
              <div key={p.n} className="ab-pillar">
                <span className="ab-pillar__n">{p.n}</span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Crafts: bento grid ------------------------------------------ */}
        <section className="container ab-block" aria-labelledby="ab-crafts">
          <div className="ab-block__head">
            <h2 id="ab-crafts" className="ab-h2">The hands behind every product</h2>
            <p className="ab-muted">Crafts our maker groups work in.</p>
          </div>
          <ul className="ab-crafts">
            {ABOUT.hands.map((h, i) => (
              <li key={h.craft} className={`ab-craft ab-craft--${i}`}>
                <img src={h.src} alt={h.alt} loading="lazy" decoding="async" style={{ objectPosition: h.pos }} />
                <span>{h.craft}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 5. Impact band -------------------------------------------------- */}
        <section className="container">
          <div className="ab-impact">
            <div>
              <h2 className="ab-impact__title">{IMPACT.title.join(' ')}</h2>
              <p>{IMPACT.body} {IMPACT.body2}</p>
            </div>
            <div className="ab-impact__btns">
              <Link className="sbtn ab-impact__solid" to={IMPACT.cta.href}>{IMPACT.cta.label}</Link>
              <Link className="sbtn ab-impact__line" to="/corporate-orders">Corporate orders</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
