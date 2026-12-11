// pages/Info/NotFound.jsx: any unknown URL.
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';

export default function NotFound() {
  useEffect(() => { document.title = 'Page not found | Prakritik'; }, []);
  return (
    <>
      <main className="page container empty">
        <p className="h-sub">404</p>
        <h1 className="page-title">This page wandered off</h1>
        <p>The link may be old or mistyped. Let’s get you somewhere lovely.</p>
        <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link className="sbtn sbtn--solid" to="/shop">Browse the shop</Link>
          <Link className="sbtn sbtn--line" to="/">Back home</Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
