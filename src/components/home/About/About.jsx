// components/home/About/About.jsx
// -----------------------------------------------------------------------------
// SECTION 2: About Prakritik.
//
// Part A (two columns):
//   left : title stays pinned (sticky) while you read
//   right: paragraphs "fill in" word by word as you scroll (ScrubWords),
//          two photos wipe open, partner chips pop in one by one
//
// Part B: "The hands behind every product", a sideways gallery.
//   The section is pinned while vertical scroll moves the photo strip
//   horizontally. A thin progress bar shows how far along you are.
//   Photo captions name the craft only (no invented people).
// -----------------------------------------------------------------------------
import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { SectionLabel, MaskWords, ScrubWords, Reveal, WipeImage, EASE, useNarrow } from '../../shared/motionKit.jsx';
import { ABOUT } from '../../../data/homeContent.js';
import './About.css';

/* -----------------------------------------------------------------------------
   Sideways gallery
----------------------------------------------------------------------------- */
function HandsGallery() {
  // Phones swipe the strip natively; desktop always drives horizontal scroll
  // from vertical downscrolling with no horizontal scrollbar.
  const narrow = useNarrow();
  const isStatic = narrow;
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [distance, setDistance] = useState(0); // how far the strip must travel (px)

  // Measure the strip: distance = strip width - viewport width (excluding vertical scrollbar).
  useLayoutEffect(() => {
    const measure = () => {
      if (!trackRef.current) return;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      setDistance(Math.max(0, trackRef.current.scrollWidth - vw));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(trackRef.current);
    window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
    }
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const bar = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section
      ref={sectionRef}
      className={`hands${isStatic ? ' hands--static' : ''}`}
      // Section height = 1 screen + the sideways distance, so 1px of vertical
      // scroll moves the strip 1px sideways.
      style={isStatic ? undefined : { height: `calc(100vh + ${distance}px)` }}
      aria-label="The hands behind every product"
    >
      <div className="hands__stage">
        <motion.div ref={trackRef} className="hands__track" style={isStatic ? undefined : { x }}>
          {/* First panel: the title card */}
          <div className="hands__intro">
            <p className="hands__kicker">Women-led · Community-made</p>
            <h3 className="hands__title">The hands behind every product.</h3>
            <p className="hands__hint" aria-hidden="true">Keep scrolling</p>
          </div>

          {ABOUT.hands.map((h, i) => (
            <figure className={`hand-card hand-card--${h.shape ?? (i % 3)}`} key={h.src}>
              <div className="hand-card__img">
                <img src={h.src} alt={h.alt} loading="lazy" style={{ objectPosition: h.pos }} />
              </div>
              <figcaption>
                <span>{String(i + 1).padStart(2, '0')}</span>
                {h.craft}
              </figcaption>
            </figure>
          ))}
        </motion.div>

        {/* Progress line along the bottom */}
        {!isStatic && (
          <div className="hands__progress container" aria-hidden="true">
            <motion.span style={{ scaleX: bar }} />
          </div>
        )}
      </div>
    </section>
  );
}

/* =============================================================================
   SECTION
   ============================================================================= */
export default function About() {
  return (
    <div id="about" className="about">
      <section className="section about__main" aria-labelledby="about-title">
        <div className="container about__grid">
          {/* ---------- Left: pinned title ---------- */}
          <div className="about__left">
            <div className="about__sticky">
              <SectionLabel n="03">{ABOUT.label}</SectionLabel>
              <h2 id="about-title" className="h-display about__title">
                <MaskWords text={ABOUT.title[0]} />
                <MaskWords text={ABOUT.title[1]} className="h-light" delay={0.25} />
              </h2>
            </div>
          </div>

          {/* ---------- Right: reading column ---------- */}
          <div className="about__right">
            <ScrubWords className="about__lead" text={ABOUT.paragraphs[0]} />

            <div className="about__photos">
              <WipeImage className="about__photo about__photo--a" src="/images/market-fabric.jpg" alt="A woman examining handwoven fabric at a market" drift={60} />
              <WipeImage className="about__photo about__photo--b" src="/images/artisan-pottery-floor.jpg" alt="A woman shaping pottery" drift={70} delay={0.15} from="left" />
            </div>

            <ScrubWords className="about__lead" text={ABOUT.paragraphs[1]} />

            {/* Who we work with: chips pop in one after another */}
            <ul className="about__partners" aria-label="Who we work with">
              {ABOUT.partners.map((p, i) => (
                <motion.li
                  key={p}
                  className="tag about__chip"
                  initial={{ opacity: 0, scale: 0.6, y: 20 }}
                  whileInView={{ opacity: 1, scale: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, ease: EASE, delay: i * 0.1 }}
                >
                  {p}
                </motion.li>
              ))}
            </ul>

            <Reveal as="p" className="about__closing">{ABOUT.closing}</Reveal>
          </div>
        </div>
      </section>

      <HandsGallery />
    </div>
  );
}
