// pages/Info/CmsPage.jsx
// -----------------------------------------------------------------------------
// /pages/:slug — renders any active CMS page managed in Admin > CMS Pages.
// Fetches GET /api/site/pages/:slug (sanitized HTML) and applies its SEO block.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import NotFound from './NotFound.jsx';
import { api } from '../../lib/api.js';
import { useSeo } from '../../hooks/useSeo.js';
import './Info.css';

export default function CmsPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let live = true;
    setPage(null);
    setMissing(false);
    api(`/site/pages/${encodeURIComponent(slug)}`)
      .then((d) => live && setPage(d.page))
      .catch(() => live && setMissing(true));
    return () => { live = false; };
  }, [slug]);

  useSeo({ title: page?.title, description: page?.intro, seo: page?.seo, path: `/pages/${slug}` });

  if (missing) return <NotFound />;

  return (
    <>
      <main className="page container">
        {!page ? (
          <div className="page-head"><p className="page-lede">Loading…</p></div>
        ) : (
          <>
            <header className="page-head">
              <ol className="crumbs"><li><Link to="/">Home</Link></li><li>{page.title}</li></ol>
              <h1 className="page-title">{page.title}</h1>
              {page.intro && <p className="page-lede">{page.intro}</p>}
            </header>
            <article className="prose" style={{ maxWidth: 780 }} dangerouslySetInnerHTML={{ __html: page.content || '' }} />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
