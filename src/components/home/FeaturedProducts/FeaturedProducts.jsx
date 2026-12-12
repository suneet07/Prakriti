// components/home/FeaturedProducts/FeaturedProducts.jsx
// -----------------------------------------------------------------------------
// SECTION 1c: Featured products grid + "View all products".
//
// The cards themselves live in components/shop/ProductCard.jsx (shared with
// the shop page). Products: the 8 featured items of the real catalogue.
//
// Animations:
//   - heading words rise out of masks
//   - cards: photo frame wipes open, staggered across each row
//   - columns move at slightly different speeds on scroll (2nd & 4th column
//     lag behind), so the grid feels layered instead of flat
//   - hover: 3D tilt toward the cursor + photo zooms in, a light glare
//     follows the cursor across the photo
//   - Add to Cart: button morphs to "Added", navbar cart badge counts up
// -----------------------------------------------------------------------------
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useScroll, useTransform } from 'motion/react';
import { SectionLabel, MaskWords, Reveal, Magnetic } from '../../shared/motionKit.jsx';
import ProductCard from '../../shop/ProductCard.jsx';
import { useCatalog } from '../../../context/CatalogContext.jsx'; // featured = admin "Featured" switch
import './FeaturedProducts.css';

/* =============================================================================
   SECTION
   ============================================================================= */
export default function FeaturedProducts() {
  const { featured: PRODUCTS } = useCatalog();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // Even columns (2nd, 4th) drift a bit slower than odd ones: layered grid.
  const lagEven = useTransform(scrollYProgress, [0, 1], [70, -70]);
  const lagOdd = useTransform(scrollYProgress, [0, 1], [0, 0]);

  return (
    <section id="featured" ref={ref} className="section featured" aria-labelledby="featured-title">
      <div className="container">
        <div className="featured__head">
          <div>
            <SectionLabel n="02">Featured products</SectionLabel>
            <MaskWords as="h2" className="h-display" text="Made by hand, chosen with care." />
          </div>
          <Reveal className="featured__aside" delay={0.2}>
            <p>Each piece comes from a women-led enterprise, self-help group or artisan collective.</p>
          </Reveal>
        </div>

        <div className="featured__grid">
          {PRODUCTS.map((p, i) => (
            <ProductCard key={p.slug} product={p} index={i} lag={i % 2 ? lagEven : lagOdd} />
          ))}
        </div>

        <div className="featured__more">
          <Magnetic>
            <Link className="btn btn--primary btn--big" to="/shop">
              <span>View all products</span>
            </Link>
          </Magnetic>
        </div>
      </div>
    </section>
  );
}
