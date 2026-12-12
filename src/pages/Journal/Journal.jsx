// pages/Journal/Journal.jsx
// -----------------------------------------------------------------------------
// /journal        list of Gifting Journal posts (first one featured, big)
// /journal/:slug  one post, with "Gifts from this story" product cards
// Posts live in data/journal.js.
// -----------------------------------------------------------------------------
import { Fragment, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import ProductCard from '../../components/shop/ProductCard.jsx';
import NotFound from '../Info/NotFound.jsx';
import { POSTS } from '../../data/journal.js';
import { useCatalog } from '../../context/CatalogContext.jsx'; // live, admin-managed catalogue
import './Journal.css';

const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
// Newest first
const SORTED = [...POSTS].sort((a, b) => b.date.localeCompare(a.date));

/* "**bold** rest" -> <b>bold</b> rest */
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>
  );
}

export function JournalList() {
  const reduce = useReducedMotion();
  useEffect(() => { document.title = 'Gifting Journal | Prakritik'; }, []);
  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Journal</li></ol>
          <h1 className="page-title">The Gifting <em>Journal</em></h1>
          <p className="page-lede">Ideas, rituals and little guides for giving with heart.</p>
        </header>
        <div className="jlist">
          {SORTED.map((p, i) => (
            <motion.article
              key={p.slug}
              className={`jcard${i === 0 ? ' jcard--lead' : ''}`}
              initial={reduce ? false : { opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-8%' }}
              transition={{ duration: 0.8, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link to={`/journal/${p.slug}`} className="jcard__img"><img src={p.img} alt="" loading="lazy" /></Link>
              <div className="jcard__body">
                <p className="jcard__meta">{p.category} · {fmt(p.date)} · {p.readMinutes} min read</p>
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
  const post = POSTS.find((p) => p.slug === slug);
  const { bySlug } = useCatalog();
  useEffect(() => { if (post) document.title = `${post.title} | Prakritik`; }, [post]);
  if (!post) return <NotFound />;

  const gifts = post.products.map((s) => bySlug.get(s)).filter(Boolean);
  const others = SORTED.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <>
      <main className="page container jpost">
        <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/journal">Journal</Link></li><li>{post.title}</li></ol>
        <header className="jpost__head">
          <p className="jcard__meta">{post.category} · {fmt(post.date)} · {post.readMinutes} min read</p>
          <h1 className="page-title">{post.title}</h1>
        </header>
        <motion.div
          className="jpost__hero"
          initial={reduce ? false : { clipPath: 'inset(12% 12% 12% 12% round 24px)' }}
          animate={{ clipPath: 'inset(0% 0% 0% 0% round 24px)' }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <img src={post.img} alt="" />
        </motion.div>

        <article className="prose jpost__body">
          {post.body.map((b, i) => {
            if (b.h) return <h2 key={i}>{b.h}</h2>;
            if (b.quote) return <blockquote key={i}>{b.quote}</blockquote>;
            if (b.list) return <ul key={i}>{b.list.map((t) => <li key={t}><Rich text={t} /></li>)}</ul>;
            return <p key={i}><Rich text={b.p} /></p>;
          })}
          <p className="jpost__tags">{post.tags.map((t) => <span key={t} className="pill">{t}</span>)}</p>
        </article>

        {gifts.length > 0 && (
          <section className="jpost__gifts">
            <h2 className="h-sub">Gifts from this story</h2>
            <div className="shop__grid prod__related-grid">
              {gifts.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
            </div>
          </section>
        )}

        <section className="jpost__more">
          <h2 className="h-sub">Keep reading</h2>
          <div className="jlist jlist--two">
            {others.map((p) => (
              <article key={p.slug} className="jcard">
                <Link to={`/journal/${p.slug}`} className="jcard__img"><img src={p.img} alt="" loading="lazy" /></Link>
                <div className="jcard__body">
                  <p className="jcard__meta">{p.category} · {fmt(p.date)}</p>
                  <h2><Link to={`/journal/${p.slug}`}>{p.title}</Link></h2>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
