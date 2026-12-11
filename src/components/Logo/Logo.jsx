// components/Logo/Logo.jsx
// -----------------------------------------------------------------------------
// LOGO PLACEHOLDER.
// Mirrors the current brand mark: a green two-leaf sprout + "PRAKRITIK" wordmark
// with "by Sarvpriye Foundation" underneath, recoloured for the white theme.
//
// TO USE THE REAL LOGO: drop the file in /public (e.g. /public/logo.svg) and
// replace the <svg> + text below with:
//   <img src="/logo.svg" alt="Prakritik by Sarvpriye Foundation" height="40" />
// Keep the outer <Link className="logo"> so the navbar layout doesn't change.
// -----------------------------------------------------------------------------
import { Link } from 'react-router-dom';
import './Logo.css';

// Always links to the home page (router Link, no full reload). onClick lets
// the navbar smooth-scroll to the top when we're already on the home page.
export default function Logo({ onClick }) {
  return (
    <Link className="logo" to="/" onClick={onClick} aria-label="Prakritik by Sarvpriye Foundation, home">
      {/* Sprout mark: two leaves opening around a small seed (placeholder art). */}
      <svg className="logo__mark" viewBox="0 0 40 40" aria-hidden="true">
        {/* left leaf */}
        <path d="M19 33C10 32 5 24 6 13c8 1 14 7 13 20z" fill="var(--forest)" />
        {/* right leaf, lighter for depth */}
        <path d="M21 33c9-1 14-9 13-20-8 1-14 7-13 20z" fill="var(--moss)" />
        {/* centre vein / stem */}
        <path d="M20 35V18" stroke="var(--forest)" strokeWidth="1.6" strokeLinecap="round" />
        {/* seed / figure dot in turmeric, like the yellow figure in the old logo */}
        <circle cx="20" cy="12" r="3.2" fill="var(--turmeric)" />
      </svg>

      <span className="logo__text">
        <span className="logo__name">Prakritik</span>
        <span className="logo__by">by Sarvpriye Foundation</span>
      </span>
    </Link>
  );
}
