// pages/Journal/Journal.jsx
// -----------------------------------------------------------------------------
// /journal        list of Gifting Journal posts (admin-managed via /api/site/blog,
//                 falling back to data/journal.js when offline or empty)
// /journal/:slug  one post (renders clean HTML content from the admin editor, or
//                 the structured blocks from data/journal.js)
//
// Client review 2026-12-14:
//   - list page: "so much white space at top right", then "less white space".
//     Remade as one dense block: compact header row, lead story with its
//     title on the photo beside a stacked list of the other stories and a
//     help box, then "Gifts from the journal" product picks.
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
import { rupees } from '../../lib/pricing.js';
import './Journal.css';
import { focus } from '../../lib/focus.js'; // keep photo subjects in view when cropped

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const SORTED = [...POSTS].sort((a, b) => b.date.localeCompare(a.date));

/* "**bold** rest" -> <b>bold</b> rest */
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>
  );
}

/* Heading text -> id for in-page links: "The three-layer formula" -> "the-three-layer-formula" */
const slugify = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/* "personalised-gifting" -> "Personalised Gifting" (already-pretty names pass through) */
const prettyCat = (c) => (c ? String(c).replace(/[-_]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) : '');

/* Normalise an API blog card to the same shape as static POSTS. */
const normApiPost = (p) => ({
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt || '',
  img: p.image || '',
  imageAlt: p.imageAlt || '',
  // The API sends category slugs ("personalised-gifting"): show them as words ("Personalised Gifting").
  category: prettyCat(p.categories?.[0]) || 'Journal',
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
  const { bySlug } = useCatalog();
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

  const [lead, ...rest] = posts;
  // "Gifts from the journal": products the stories link to (static posts list
  // their product slugs), first 4 found in the live catalogue, no repeats.
  const gifts = useMemo(() => {
    const seen = new Set();
    return POSTS.flatMap((p) => p.products || [])
      .filter((sl) => !seen.has(sl) && seen.add(sl))
      .map((sl) => bySlug.get(sl))
      .filter(Boolean)
      .slice(0, 4);
  }, [bySlug]);

  // Small fade-up for cards (skipped for reduced motion).
  const fade = (i) => (reduce ? {} : {
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <>
      {/* Remade 2026-12-14 (client: "less white space"). One dense block:
          compact header row, then the lead story (title on the photo) beside a
          stacked list of the other stories + a help box, then gift picks. */}
      <main className="container jl">
        <header className="jl__head">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Journal</li></ol>
            <h1 className="jl__title">The Gifting <em>Journal</em></h1>
          </div>
          <p className="jl__lede">
            Ideas, rituals and little guides for giving with heart.
            <span>{posts.length} {posts.length === 1 ? 'story' : 'stories'}</span>
          </p>
        </header>

        {lead && (
          <div className="jl__grid">
            {/* Lead story: title sits on the photo, so no empty column beside it */}
            <motion.article className="jl-lead" {...fade(0)}>
              <Link to={`/journal/${lead.slug}`} className="jl-lead__link">
                <img src={lead.img} alt={lead.imageAlt || ''} style={focus(lead.img)} />
                <div className="jl-lead__text">
                  <p className="jl-meta">{lead.category} · {fmt(lead.date)}{lead.readMinutes ? ` · ${lead.readMinutes} min read` : ''}</p>
                  <h2>{lead.title}</h2>
                  <p className="jl-lead__excerpt">{lead.excerpt}</p>
                  <span className="jl-lead__more">Read the story →</span>
                </div>
              </Link>
            </motion.article>

            {/* Other stories as compact rows, then a help box to close the column */}
            <div className="jl__side">
              {rest.map((p, i) => (
                <motion.article key={p.slug} className="jl-row" {...fade(i + 1)}>
                  <Link to={`/journal/${p.slug}`} className="jl-row__img"><img src={p.img} alt={p.imageAlt || ''} loading="lazy" style={focus(p.img)} /></Link>
                  <div>
                    <p className="jl-meta">{p.category} · {fmt(p.date)}</p>
                    <h2><Link to={`/journal/${p.slug}`}>{p.title}</Link></h2>
                    <p className="jl-row__excerpt">{p.excerpt}</p>
                  </div>
                </motion.article>
              ))}
              <div className="jl-help">
                <p><b>Not sure what to gift?</b> Tell us the occasion and budget, and we’ll put a hamper together.</p>
                <div>
                  <Link className="sbtn sbtn--solid" to="/shop">Shop gifts</Link>
                  <Link className="sbtn sbtn--line" to="/corporate-orders">Custom hamper</Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {gifts.length > 0 && (
          <section className="jl__gifts">
            <div className="jl__gifts-head">
              <h2 className="h-sub">Gifts from the journal</h2>
              <Link to="/shop" className="jl-lead__more">See all gifts →</Link>
            </div>
            <div className="shop__grid jl__gifts-grid">
              {gifts.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
            </div>
          </section>
        )}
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
  const { bySlug, featured } = useCatalog();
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


  // Sub-headings get ids so the "In this story" list can jump to them.
  // API posts: add ids inside the HTML; static posts: ids come from slugify(b.h).
  const { html, toc } = useMemo(() => {
    if (!post) return { html: '', toc: [] };
    if (post.fromApi && post.content) {
      if (typeof DOMParser === 'undefined') return { html: post.content, toc: [] };
      const doc = new DOMParser().parseFromString(`<div>${post.content}</div>`, 'text/html');
      const list = [];
      doc.querySelectorAll('h2').forEach((h) => {
        const id = h.id || slugify(h.textContent);
        h.id = id;
        list.push({ id, text: h.textContent.trim().replace(/^\d+[.)]\s*/, '') });   // the list adds its own numbers
      });
      return { html: doc.body.firstElementChild.innerHTML, toc: list };
    }
    return { html: '', toc: (post.body || []).filter((b) => b.h).map((b) => ({ id: slugify(b.h), text: b.h.replace(/^\d+[.)]\s*/, '') })) };
  }, [post]);

  if (!post && checked) return <NotFound />;
  if (!post) return <main className="page container"><p className="page-lede">Loading…</p></main>;

  // Gifts for the sidebar / bottom grid: the story's own picks, else featured products.
  // (plain values, not hooks: this runs after the early returns above)
  const ownGifts = (staticPost?.products || []).map((s) => bySlug.get(s)).filter(Boolean);
  const gifts = ownGifts.length ? ownGifts : (featured || []).slice(0, 4);
  const others = apiData?.related?.length ? apiData.related : SORTED.filter((p) => p.slug !== post.slug).slice(0, 2);

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
  };

  // Share buttons (used in the header; WhatsApp + copy link)
  const share = (
    <div className="jpost__share" aria-label="Share this story">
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
    </div>
  );

  return (
    <>
      {/* Thin reading-progress bar under the navbar */}
      {!reduce && <motion.div className="jpost__progress" style={{ scaleX: progress }} aria-hidden="true" />}

      {/* Layout (client: "so much white space on right and left"): uses the full
          page width. Top: title block left + wide photo right. Body: contents
          list left | story | gift picks + help box right (both sticky). */}
      <main className="container jpost">
        <ol className="crumbs jpost__crumbs"><li><Link to="/">Home</Link></li><li><Link to="/journal">Journal</Link></li><li>{post.title}</li></ol>

        <header className="jpost__top">
          <div className="jpost__head">
            <span className="jpost__cat">{post.category}</span>
            <h1 className="jpost__title">{post.title}</h1>
            <p className="jpost__meta">
              {[fmt(post.date), post.readMinutes ? `${post.readMinutes} min read` : '', post.author].filter(Boolean).join('  ·  ')}
            </p>
            {post.excerpt && <p className="jpost__lede">{post.excerpt}</p>}
            {share}
          </div>
          {post.img && (
            <motion.div
              className="jpost__hero"
              initial={reduce ? false : { clipPath: 'inset(6% 6% 6% 6% round 24px)' }}
              animate={{ clipPath: 'inset(0% 0% 0% 0% round 24px)' }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            >
              <img src={post.img} alt={post.imageAlt || ''} style={focus(post.img)} />
            </motion.div>
          )}
        </header>

        <div className="jpost__layout">
          {/* Left: "In this story" contents (sticky). Hidden when the story has no sub-headings. */}
          <nav className="jpost__toc" aria-label="In this story">
            {toc.length > 0 && (
              <>
                <p className="jpost__side-title">In this story</p>
                <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{t.text}</a></li>)}</ol>
              </>
            )}
            <Link className="jpost__back" to="/journal">← All stories</Link>
          </nav>

          <article className="prose jpost__body">
            {html ? (
              <div dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              (post.body || []).map((b, i) => {
                if (b.h) return <h2 key={i} id={slugify(b.h)}>{b.h}</h2>;
                if (b.quote) return <blockquote key={i}>{b.quote}</blockquote>;
                if (b.list) return <ul key={i}>{b.list.map((t) => <li key={t}><Rich text={t} /></li>)}</ul>;
                return <p key={i}><Rich text={b.p} /></p>;
              })
            )}
            {post.tags?.length > 0 && <p className="jpost__tags">{post.tags.map((t) => <span key={t} className="pill">{t}</span>)}</p>}
          </article>

          {/* Right: gift picks as compact rows + help box (sticky) */}
          <aside className="jpost__aside" aria-label="Gifts from this story">
            {gifts.length > 0 && (
              <div className="jpost__picks">
                <p className="jpost__side-title">Gifts from this story</p>
                {gifts.map((g) => (
                  <Link key={g.slug} to={`/product/${g.slug}`} className="jpick">
                    <img src={g.img} alt="" loading="lazy" style={focus(g.img)} />
                    <span className="jpick__name">{g.name}</span>
                    <span className="jpick__price">{rupees(g.price)}</span>
                  </Link>
                ))}
              </div>
            )}
            <div className="jpost__end">
              <p>Looking for a gift like this, or a custom hamper for an event?</p>
              <div>
                <Link className="sbtn sbtn--solid" to="/shop">Shop gifts</Link>
                <Link className="sbtn sbtn--line" to="/corporate-orders">Custom hamper</Link>
              </div>
            </div>
          </aside>
        </div>

        {/* Phones / tablets: the sidebar picks are hidden, so show full product cards here */}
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
            {/* Compact rows (same as the list page) */}
            <div className="jpost__more-grid">
              {others.map((p) => (
                <article key={p.slug} className="jl-row">
                  <Link to={`/journal/${p.slug}`} className="jl-row__img"><img src={p.img} alt={p.imageAlt || ''} loading="lazy" style={focus(p.img)} /></Link>
                  <div>
                    <p className="jl-meta">{p.category} · {fmt(p.date)}</p>
                    <h2><Link to={`/journal/${p.slug}`}>{p.title}</Link></h2>
                    <p className="jl-row__excerpt">{p.excerpt}</p>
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
