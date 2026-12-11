// pages/Info/Policy.jsx
// /shipping-policy, /returns-refunds, /privacy-policy, /terms
// One template; the text lives in data/pages.js (POLICIES, draft copy).
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { POLICIES } from '../../data/pages.js';
import './Info.css';

const NAV = [
  ['shipping-policy', 'Shipping'],
  ['returns-refunds', 'Returns & refunds'],
  ['privacy-policy', 'Privacy'],
  ['terms', 'Terms'],
];

export default function Policy({ page }) {
  const doc = POLICIES[page];
  useEffect(() => { document.title = `${doc.title} | Prakritik`; }, [doc]);

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>{doc.title}</li></ol>
          <h1 className="page-title">{doc.title}</h1>
          <p className="page-lede">{doc.lede}</p>
        </header>
        <div className="policy">
          <nav className="policy__nav" aria-label="Policies">
            {NAV.map(([slug, label]) => <Link key={slug} to={`/${slug}`} className={slug === page ? 'is-on' : ''}>{label}</Link>)}
          </nav>
          <article className="prose">
            {doc.sections.map((s) => (
              <section key={s.h}>
                <h2>{s.h}</h2>
                {s.p?.map((t) => <p key={t}>{t}</p>)}
                {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
              </section>
            ))}
            <p className="policy__updated">Last updated {doc.updated}. Questions? <Link to="/contact">Contact us</Link>.</p>
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
