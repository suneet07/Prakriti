// components/home/Corporate/Corporate.jsx
// -----------------------------------------------------------------------------
// SECTION 3: Corporate & Bulk Orders, on a deep forest-green panel.
//
//  ┌─────────────────────────────────────────────────────────────┐
//  │ 04 — Corporate & bulk orders                                 │
//  │ Thoughtful products for         ┌─────────────┐              │
//  │ meaningful corporate gifting.   │   photo of  │  01 Corporate gifting   <- active
//  │ intro text                      │   active    │  02 Festive hampers
//  │ [Request a corporate quote]     │   offering  │  03 Welcome kits ...
//  │ 1 Share → 2 We curate → 3 Delivered            │
//  └─────────────────────────────────────────────────────────────┘
//
// Animations:
//   - the green panel starts inset with round corners and grows to full
//     width as it scrolls into view
//   - offerings list: hover / focus / tap picks one; when nobody is hovering
//     it auto-advances every 3s. The photo for the active item wipes up
//     over the previous one, and a counter rolls.
//   - steps: connecting line draws itself between the three dots
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Link } from 'react-router-dom';
import { SectionLabel, MaskWords, Reveal, Magnetic, EASE } from '../../shared/motionKit.jsx';
import { CORPORATE } from '../../../data/homeContent.js';
import { CONTACT } from '../../../data/contact.js';
import './Corporate.css';

export default function Corporate() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const listRef = useRef(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const inView = useInView(listRef, { margin: '-20% 0px -20% 0px' });

  // Panel grows from inset card to full-bleed while entering the screen.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.15'] });
  const clipPath = useTransform(
    scrollYProgress,
    [0, 1],
    ['inset(0% 5% 0% 5% round 48px)', 'inset(0% 0% 0% 0% round 0px)']
  );

  // Client review 2026-12-14: "the image at centre takes a few milliseconds
  // to load". Each offering photo used to download only when its turn came,
  // so it appeared a beat late. Now all five are fetched up front (and the
  // files were re-compressed, ~60% smaller), so every switch is instant.
  useEffect(() => {
    CORPORATE.offerings.forEach((o) => {
      const im = new Image();
      im.decoding = 'async';
      im.src = o.img;
    });
  }, []);

  // Auto-advance the offerings while visible and not hovered.
  useEffect(() => {
    if (reduce || paused || !inView) return undefined;
    const t = setInterval(() => setActive((a) => (a + 1) % CORPORATE.offerings.length), 3000);
    return () => clearInterval(t);
  }, [reduce, paused, inView]);

  const current = CORPORATE.offerings[active];

  return (
    <motion.section
      id="corporate"
      ref={ref}
      className="corp"
      style={reduce ? undefined : { clipPath }}
      aria-labelledby="corp-title"
    >
      <div className="container corp__grid">
        {/* ================= Left: pitch ================= */}
        <div className="corp__pitch">
          <SectionLabel n="03" light>{CORPORATE.label}</SectionLabel>
          <MaskWords as="h2" className="corp__title" text={CORPORATE.title} />
          <Reveal as="p" className="corp__intro" delay={0.15}>{CORPORATE.intro}</Reveal>
          <Reveal as="p" className="corp__help" delay={0.25}>{CORPORATE.help}</Reveal>

          <Reveal delay={0.3}>
            <Magnetic>
              <Link className="btn btn--light btn--big" to={CORPORATE.cta.href}>
                <span>{CORPORATE.cta.label}</span>
              </Link>
            </Magnetic>
          </Reveal>

          {/* Three steps joined by a line that draws in */}
          <ol className="corp__steps">
            <motion.span
              className="corp__steps-line"
              aria-hidden="true"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}
            />
            {CORPORATE.steps.map((s, i) => (
              <motion.li
                key={s}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.4 + i * 0.25 }}
              >
                <span className="corp__dot">{i + 1}</span>
                {s}
              </motion.li>
            ))}
          </ol>
        </div>

        {/* ================= Right: offerings + photo + highlights ================= */}
        <div className="corp__right">
          <div className="corp__show" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <div className="corp__photo">
              <AnimatePresence initial={false}>
                <motion.img
                  key={current.img}
                  src={current.img}
                  alt=""
                  decoding="async"
                  style={{ objectPosition: current.pos }}
                  initial={reduce ? false : { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.25 }}
                  animate={{ clipPath: 'inset(0% 0% 0% 0%)', scale: 1 }}
                  exit={{ opacity: 1, transition: { duration: 0.9 } }} // stays under the next one while it wipes in
                  transition={{ duration: 0.9, ease: EASE }}
                />
              </AnimatePresence>
              {/* Rolling counter: 01 / 05 */}
              <span className="corp__count" aria-hidden="true">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.b key={active} initial={{ y: '100%' }} animate={{ y: '0%' }} exit={{ y: '-100%' }} transition={{ duration: 0.5, ease: EASE }}>
                    {String(active + 1).padStart(2, '0')}
                  </motion.b>
                </AnimatePresence>
                <i>/ {String(CORPORATE.offerings.length).padStart(2, '0')}</i>
              </span>
            </div>

            <ul className="corp__list" ref={listRef}>
              {CORPORATE.offerings.map((o, i) => (
                <li key={o.name}>
                  <button
                    type="button"
                    className={`corp__item${active === i ? ' is-on' : ''}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                    aria-pressed={active === i}
                  >
                    <span className="corp__item-n">{String(i + 1).padStart(2, '0')}</span>
                    <span className="corp__item-name">{o.name}</span>
                    {/* timer bar: fills while this item is showing (auto mode) */}
                    {active === i && !paused && !reduce && (
                      <motion.span className="corp__timer" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 3, ease: 'linear' }} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Bottom-right details card: balances the left column steps */}
          <div className="corp__meta">
            <ul className="corp__highlights">
              {CORPORATE.highlights.map((h) => (
                <li key={h.title}>
                  <strong>{h.title}</strong>
                  <span>{h.note}</span>
                </li>
              ))}
            </ul>
            <p className="corp__direct">
              Prefer to talk directly? Call <a href={CONTACT.phoneHref}>{CONTACT.phone}</a> or{' '}
              <a href={CONTACT.whatsapp} target="_blank" rel="noreferrer">WhatsApp our curation team</a>.
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
