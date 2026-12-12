// pages/Journal/Journal.jsx
// -----------------------------------------------------------------------------
// /journal        list of Gifting Journal posts (admin-managed via /api/site/blog,
//                 falling back to data/journal.js when offline or empty)
// /journal/:slug  one post (renders clean HTML content from the admin editor, or
//                 the structured blocks from data/journal.js)
// -----------------------------------------------------------------------------
import { Fragment, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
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
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Journal</li></ol>
          <h1 className="page-title">The Gifting <em>Journal</em></h1>
          <p className="page-lede">Ideas, rituals and little guides for giving with heart.</p>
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
  useSeo({ title: post?.title, description: post?.excerpt, seo: post?.seo, image: post?.img, path: `/journal/${slug}` });

  if (!post && checked) return <NotFound />;
  if (!post) return <main className="page container"><p className="page-lede">Loading…</p></main>;

  const gifts = (staticPost?.products || []).map((s) => bySlug.get(s)).filter(Boolean);
  const others = apiData?.related?.length ? apiData.related : SORTED.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <>
      <main className="page container jpost">
        <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/journal">Journal</Link></li><li>{post.title}</li></ol>
        <header className="jpost__head">
          <p className="jcard__meta">
            {post.category} · {fmt(post.date)}
            {post.author ? ` · ${post.author}` : ''}
            {post.readMinutes ? ` · ${post.readMinutes} min read` : ''}
          </p>
          <h1 className="page-title">{post.title}</h1>
        </header>
        {post.img && (
          <motion.div
            className="jpost__hero"
            initial={reduce ? false : { clipPath: 'inset(12% 12% 12% 12% round 24px)' }}
            animate={{ clipPath: 'inset(0% 0% 0% 0% round 24px)' }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <img src={post.img} alt={post.imageAlt || ''} />
          </motion.div>
        )}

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
        </article>

        {gifts.length > 0 && (
          <section className="jpost__gifts">
            <h2 className="h-sub">Gifts from this story</h2>
            <div className="shop__grid prod__related-grid">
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
