// pages/Info/Faqs.jsx
// /faqs: grouped questions, each opens/closes smoothly (one at a time per group).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import { FAQS } from '../../data/pages.js';
import HelpCard from '../../components/shared/HelpCard.jsx'; // right-side help card (no empty side space)
import './Info.css';

export default function Faqs() {
  const [open, setOpen] = useState('0-0'); // "group-item" of the open answer
  useEffect(() => { document.title = 'FAQs | Prakritik'; }, []);

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>FAQs</li></ol>
          <h1 className="page-title">Questions, <em>answered</em></h1>
          <p className="page-lede">Can’t find yours? <Link to="/contact">Send us a message</Link> and we’ll help.</p>
        </header>

        {/* Questions on the left (two columns of groups), help card on the right */}
        <div className="faqs-wrap">
        <div className="faqs">
          {FAQS.map((g, gi) => (
            <section key={g.group} className="faqs__group">
              <h2 className="h-sub">{g.group}</h2>
              {g.items.map((it, ii) => {
                const id = `${gi}-${ii}`;
                const isOpen = open === id;
                return (
                  <div key={id} className={`faq${isOpen ? ' is-open' : ''}`}>
                    <button type="button" className="faq__q" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : id)}>
                      {it.q}<span aria-hidden="true">+</span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div className="faq__a" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                          <p>{it.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        <HelpCard hide={['faqs']} />
        </div>
      </main>
      <Footer />
    </>
  );
}
