// components/home/ReviewsStrip/ReviewsStrip.jsx
// -----------------------------------------------------------------------------
// "Loved by our customers": the latest 4- and 5-star reviews written on product
// pages (GET /api/reviews/latest). Renders NOTHING until real reviews exist,
// so the home page never shows made-up testimonials.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { api } from '../../../lib/api.js';
import './ReviewsStrip.css';
import { focus } from '../../../lib/focus.js'; // keep photo subjects in view when cropped

export default function ReviewsStrip() {
  const reduce = useReducedMotion();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api('/reviews/latest').then((d) => setReviews(d.reviews)).catch(() => {});
  }, []);

  if (!reviews.length) return null;
  return (
    <section className="rstrip" aria-labelledby="rstrip-title">
      <div className="container">
        <h2 id="rstrip-title" className="rstrip__title">Loved by our <em>customers</em></h2>
        <div className="rstrip__row" data-lenis-prevent-wheel>
          {reviews.map((r, i) => (
            <motion.figure
              key={r.id}
              className="rstrip__card"
              initial={reduce ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="rstrip__stars" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}</p>
              <blockquote><b>{r.title}</b>{r.body && <> {r.body}</>}</blockquote>
              <figcaption>
                {r.productImg && <img src={r.productImg} alt="" style={focus(r.productImg)} />}
                <span>{r.name}{r.verified && <small> · Verified buyer</small>}<br /><Link to={`/product/${r.product}`}>{r.productName}</Link></span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
