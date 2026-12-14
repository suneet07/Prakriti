// pages/Journal/Journal.jsx
// -----------------------------------------------------------------------------
// /journal        list of Gifting Journal posts (admin-managed via /api/site/blog,
//                 falling back to data/journal.js when offline or empty)
// /journal/:slug  one post (renders clean HTML content from the admin editor, or
//                 the structured blocks from data/journal.js)
//
// Client review 2026-12-14:
//   - list page: "so much white space at top right". The header is now a
//     two-column row (title left, intro + post count right) so the top is
//     balanced.
//   - post page: "improve the page properly". Rebuilt as a centred editorial
//     layout: category pill, title, meta and intro on top; wide photo; a
//     narrow reading column with drop cap, styled sub-headings, lists and
//     pull quotes; a reading-progress bar; share buttons (WhatsApp / copy
//     link); then "Gifts from this story" and "Keep reading".
// -----------------------------------------------------------------------------
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import ProductCard from '../../components/shop/ProductCard.jsx';
import NotFound from '../Info/NotFound.jsx';
import { POSTS } from '../../data/journal.js';
import { useCatalog } from '../../context/CatalogContext.jsx'; // live, admin-managed catalogue
import { api } from '../../lib/api.js';
import { useSeo } from '../../hooks/useSeo.js';
import './Journal.css';

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const SORTED = [...POSTS].sort((a, b) => b.date.localeCompare(a.date));

/* "**bold** rest" -> <b>bold</b> rest */
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>
  );
}

/* Normalise an API blog card to the same shape as static POSTS. */
const normApiPost = (p) => ({
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt || '',
  img: p.image || '',
  imageAlt: p.imageAlt || '',
  category: p.categories?.[0] || 'Journal',
  date: p.publishedAt || '',
  author: p.author || '',
  tags: p.tags || [],
  content: p.content || '',
  seo: p.seo || null,
  fromApi: true,
});

export function JournalList() {
  const reduce = useReducedMotion();
  const [posts, setPosts] = useState(SORTED);
  useSeo({ title: 'Gifting Journal', description: 'Ideas, rituals and little guides for giving with heart.', path: '/journal' });

  useEffect(() => {
    let live = true;
    api('/site/blog')
      .then((d) => {
        if (live && d?.posts?.length) setPosts(d.posts.map(normApiPost));
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  return (
    <>
      <main className="page container">
        {/* Two columns: title left, intro right (no empty top-right corner). */}
        <header className="page-head jlist__head">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Journal</li></ol>
            <h1 className="page-title">The Gifting <em>Journal</em></h1>
          </div>
          <div className="jlist__intro">
            <p className="page-lede">Ideas, rituals and little guides for giving with heart.</p>
            <p className="jlist__count">{posts.length} {posts.length === 1 ? 'story' : 'stories'}</p>
          </div>
        </header>
        <div className="jlist">
          {posts.map((p, i) => (
            <motion.article
              key={p.slug}
              className={`jcard${i === 0 ? ' jcard--lead' : ''}`}
              initial={reduce ? false : { opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8%' }}
              transition={{ duration: 0.8, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link to={`/journal/${p.slug}`} className="jcard__img"><img src={p.img} alt={p.imageAlt || ''} loading="lazy" /></Link>
              <div className="jcard__body">
                <p className="jcard__meta">{p.category} · {fmt(p.date)}{p.readMinutes ? ` · ${p.readMinutes} min read` : ''}</p>
                <h2><Link to={`/journal/${p.slug}`}>{p.title}</Link></h2>
                <p>{p.excerpt}</p>
                <Link className="jcard__more" to={`/journal/${p.slug}`}>Read the story →</Link>
              </div>
            </motion.article>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}

export function JournalPost() {
  const { slug } = useParams();
  const reduce = useReducedMotion();
  const staticPost = POSTS.find((p) => p.slug === slug);
  const [apiData, setApiData] = useState(null);
  const [checked, setChecked] = useState(false);
  const { bySlug } = useCatalog();
  const [copied, setCopied] = useState(false);
  // Reading progress (0 -> 1 over the whole page), smoothed.
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });

  useEffect(() => {
    let live = true;
    setApiData(null);
    setChecked(false);
    api(`/site/blog/${encodeURIComponent(slug)}`)
      .then((d) => {
        if (!live) return;
        if (d?.post) setApiData({ post: normApiPost(d.post), related: (d.related || []).map(normApiPost) });
        setChecked(true);
      })
      .catch(() => live && setChecked(true));
    return () => { live = false; };
  }, [slug]);

  const post = apiData?.post || staticPost;
  // Article structured data for search engines (memoised: stable between renders).
  const articleSchema = useMemo(() => (post ? {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: post.img ? [`${window.location.origin}${post.img}`] : undefined,
    datePublished: post.date,
    author: { '@type': 'Organization', name: post.author || 'Prakritik' },
    publisher: { '@type': 'Organization', name: 'Prakritik' },
    mainEntityOfPage: `${window.location.origin}/journal/${post.slug}`,
  } : null), [post]);
  useSeo({ title: post?.title, description: post?.excerpt, seo: post?.seo, image: post?.img, path: `/journal/${slug}`, schema: articleSchema });

  if (!post && checked) return <NotFound />;
  if (!post) return <main className="page container"><p className="page-lede">Loading…</p></main>;

  const gifts = (staticPost?.products || []).map((s) => bySlug.get(s)).filter(Boolean);
  const others = apiData?.related?.length ? apiData.related : SORTED.filter((p) => p.slug !== post.slug).slice(0, 2);

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
  };

  return (
    <>
      {/* Thin reading-progress bar under the navbar */}
      {!reduce && <motion.div className="jpost__progress" style={{ scaleX: progress }} aria-hidden="true" />}

      <main className="page container jpost">
        <ol className="crumbs jpost__crumbs"><li><Link to="/">Home</Link></li><li><Link to="/journal">Journal</Link></li><li>{post.title}</li></ol>

        {/* Centred header: category, title, meta, intro */}
        <header className="jpost__head">
          <span className="jpost__cat">{post.category}</span>
          <h1 className="page-title">{post.title}</h1>
          <p className="jpost__meta">
            {[fmt(post.date), post.readMinutes ? `${post.readMinutes} min read` : '', post.author].filter(Boolean).join('  ·  ')}
          </p>
          {post.excerpt && <p className="jpost__lede">{post.excerpt}</p>}
        </header>

        {post.img && (
          <motion.div
            className="jpost__hero"
            initial={reduce ? false : { clipPath: 'inset(8% 8% 8% 8% round 24px)' }}
            animate={{ clipPath: 'inset(0% 0% 0% 0% round 24px)' }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <img src={post.img} alt={post.imageAlt || ''} />
          </motion.div>
        )}

        <div className="jpost__layout">
          {/* Share rail: sticky on desktop, a row above the text on phones */}
          <aside className="jpost__share" aria-label="Share this story">
            <span>Share</span>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a8.4 8.4 0 0 0-7.2 12.8L3.7 20.5l4.3-1.1A8.4 8.4 0 1 0 12 3.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M9.2 8.6c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .4-.1.6l-.4.5c-.1.1-.1.3 0 .5.5.9 1.3 1.7 2.3 2.2.2.1.4.1.5 0l.5-.5c.2-.2.4-.2.6-.1l1.4.7c.2.1.3.3.3.5 0 .9-.7 1.6-1.6 1.6-3.1-.2-6-3.1-6.2-6.2 0-.5.2-.9.4-1.3Z" fill="currentColor" /></svg>
            </a>
            <button type="button" onClick={copyLink} aria-label="Copy link">
              {copied ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              )}
            </button>
            {copied && <em className="jpost__copied" role="status">Link copied</em>}
          </aside>

          <article className="prose jpost__body">
            {post.fromApi && post.content ? (
              <div dangerouslySetInnerHTML={{ __html: post.content }} />
            ) : (
              (post.body || []).map((b, i) => {
                if (b.h) return <h2 key={i}>{b.h}</h2>;
                if (b.quote) return <blockquote key={i}>{b.quote}</blockquote>;
                if (b.list) return <ul key={i}>{b.list.map((t) => <li key={t}><Rich text={t} /></li>)}</ul>;
                return <p key={i}><Rich text={b.p} /></p>;
              })
            )}
            {post.tags?.length > 0 && <p className="jpost__tags">{post.tags.map((t) => <span key={t} className="pill">{t}</span>)}</p>}

            {/* Closing note with the two most useful next steps */}
            <div className="jpost__end">
              <p>Looking for a gift like this, or a custom hamper for an event?</p>
              <div>
                <Link className="sbtn sbtn--solid" to="/shop">Shop gifts</Link>
                <Link className="sbtn sbtn--line" to="/corporate-orders">Ask for a custom hamper</Link>
              </div>
            </div>
          </article>
        </div>

        {gifts.length > 0 && (
          <section className="jpost__gifts">
            <h2 className="h-sub">Gifts from this story</h2>
            <div className="shop__grid jpost__gifts-grid">
              {gifts.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section className="jpost__more">
            <h2 className="h-sub">Keep reading</h2>
            <div className="jlist jlist--two">
              {others.map((p) => (
                <article key={p.slug} className="jcard">
                  <Link to={`/journal/${p.slug}`} className="jcard__img"><img src={p.img} alt={p.imageAlt || ''} loading="lazy" /></Link>
                  <div className="jcard__body">
                    <p className="jcard__meta">{p.category} · {fmt(p.date)}</p>
                    <h2><Link to={`/journal/${p.slug}`}>{p.title}</Link></h2>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
