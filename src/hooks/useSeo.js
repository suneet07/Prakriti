// hooks/useSeo.js
// -----------------------------------------------------------------------------
// Applies per-page SEO metadata (title + suffix, meta description, canonical,
// robots, Open Graph, Twitter Card, and JSON-LD schema) using the page's own
// SEO block, the fixed-page SEO from /api/site, and global SEO defaults.
// -----------------------------------------------------------------------------
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSite } from '../context/SiteContext.jsx';

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

function setJsonLd(id, data) {
  let el = document.head.querySelector(`script[data-prk-ld="${id}"]`);
  if (!data) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.dataset.prkLd = id;
    document.head.appendChild(el);
  }
  el.textContent = typeof data === 'string' ? data : JSON.stringify(data);
}

export function useSeo({ title, description, seo, path, image } = {}) {
  const { pathname } = useLocation();
  const { site } = useSite();

  useEffect(() => {
    const p = path || pathname;
    const globalSeo = site?.settings?.seo || {};
    const pageSeo = site?.seoPages?.[p] || {};
    const s = { ...pageSeo, ...(seo || {}) };

    const suffix = globalSeo.titleSuffix ?? ' | Prakritik';
    const siteName = site?.settings?.general?.siteName || 'Prakritik';
    const rawTitle = s.title || title || (p === '/' ? `${siteName} | Products with Purpose` : siteName);
    const cleanSuffix = suffix.replace(/^[\s|–-]+/, '').trim();
    const fullTitle = suffix && cleanSuffix && !rawTitle.toLowerCase().includes(cleanSuffix.toLowerCase()) ? `${rawTitle}${suffix}` : rawTitle;
    document.title = fullTitle;

    const desc = s.description || description || globalSeo.defaultDescription || '';
    const img = s.ogImage || image || globalSeo.defaultOgImage || '';
    const origin = (site?.settings?.general?.siteUrl || window.location.origin).replace(/\/$/, '');
    const canonical = s.canonical || `${origin}${p}`;
    const idx = s.index === undefined ? (globalSeo.defaultIndex !== false) : s.index !== false;
    const fol = s.follow === undefined ? (globalSeo.defaultFollow !== false) : s.follow !== false;

    setMeta('name', 'description', desc);
    setMeta('name', 'keywords', s.metaKeywords || [s.focusKeyword, s.secondaryKeywords].filter(Boolean).join(', '));
    setMeta('name', 'robots', `${idx ? 'index' : 'noindex'}, ${fol ? 'follow' : 'nofollow'}`);
    setCanonical(canonical);

    setMeta('property', 'og:type', p.startsWith('/journal/') ? 'article' : p.startsWith('/product/') ? 'product' : 'website');
    setMeta('property', 'og:title', s.ogTitle || fullTitle);
    setMeta('property', 'og:description', s.ogDescription || desc);
    setMeta('property', 'og:image', img);
    setMeta('property', 'og:url', canonical);

    setMeta('name', 'twitter:card', img ? 'summary_large_image' : 'summary');
    setMeta('name', 'twitter:title', s.twitterTitle || s.ogTitle || fullTitle);
    setMeta('name', 'twitter:description', s.twitterDescription || s.ogDescription || desc);
    setMeta('name', 'twitter:image', img);

    // Custom JSON-LD schema if valid JSON.
    let custom = null;
    if (s.customSchema) {
      try { custom = JSON.parse(s.customSchema); } catch { custom = null; }
    }
    setJsonLd('custom', custom);

    // Organization JSON-LD on the home page.
    if (p === '/' && (globalSeo.orgName || site?.settings?.general?.siteName)) {
      const org = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: globalSeo.orgName || site.settings.general.siteName,
        url: origin,
        ...(globalSeo.orgLogo ? { logo: globalSeo.orgLogo } : {}),
        ...(globalSeo.orgPhone ? { telephone: globalSeo.orgPhone } : {}),
        ...(globalSeo.orgEmail ? { email: globalSeo.orgEmail } : {}),
        ...(globalSeo.socialLinks?.length ? { sameAs: globalSeo.socialLinks } : {}),
      };
      setJsonLd('org', org);
    } else {
      setJsonLd('org', null);
    }
  }, [title, description, seo, path, image, pathname, site]);
}
