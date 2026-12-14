// pages/Info/Policy.jsx
// /shipping-policy, /returns-refunds, /privacy-policy, /terms
// Uses the admin-managed CMS page (GET /api/site/pages/:slug) when it exists,
// falling back cleanly to the static copy in data/pages.js (POLICIES).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import HelpCard from '../../components/shared/HelpCard.jsx'; // fills the empty right side on wide screens
import { POLICIES } from '../../data/pages.js';
import { api } from '../../lib/api.js';
import { useSeo } from '../../hooks/useSeo.js';
import './Info.css';

const NAV = [
  ['shipping-policy', 'Shipping'],
  ['returns-refunds', 'Returns & refunds'],
  ['privacy-policy', 'Privacy'],
  ['terms', 'Terms'],
];

export default function Policy({ page }) {
  const fallback = POLICIES[page];
  const [cms, setCms] = useState(null);

  useEffect(() => {
    let live = true;
    setCms(null);
    api(`/site/pages/${encodeURIComponent(page)}`)
      .then((d) => live && d?.page && setCms(d.page))
      .catch(() => {});
    return () => { live = false; };
  }, [page]);

  const title = cms?.title || fallback.title;
  const lede = cms?.intro || fallback.lede;
  useSeo({ title, description: lede, seo: cms?.seo, path: `/${page}` });

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>{title}</li></ol>
          <h1 className="page-title">{title}</h1>
          {lede && <p className="page-lede">{lede}</p>}
        </header>
        <div className="policy">
          <nav className="policy__nav" aria-label="Policies">
            {NAV.map(([slug, label]) => <Link key={slug} to={`/${slug}`} className={slug === page ? 'is-on' : ''}>{label}</Link>)}
          </nav>
          <article className="prose">
            {cms?.content ? (
              <div dangerouslySetInnerHTML={{ __html: cms.content }} />
            ) : (
              fallback.sections.map((s) => (
                <section key={s.h}>
                  <h2>{s.h}</h2>
                  {s.p?.map((t) => <p key={t}>{t}</p>)}
                  {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
                </section>
              ))
            )}
            <p className="policy__updated">
              Last updated {cms?.updatedAt ? new Date(cms.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : fallback.updated}. Questions? <Link to="/contact">Contact us</Link>.
            </p>
          </article>
          {/* Right column: facts + help links, so wide screens have no empty right side */}
          <HelpCard />
        </div>
      </main>
      <Footer />
    </>
  );
}
