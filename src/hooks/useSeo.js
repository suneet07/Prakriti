// hooks/useSeo.js
// -----------------------------------------------------------------------------
// Applies per-page SEO metadata (title + suffix, meta description, canonical,
// robots, Open Graph, Twitter Card, and JSON-LD schema) using the page's own
// SEO block, the fixed-page SEO from /api/site, and global SEO defaults.
//
// Client review 2026-12-14 ("do proper SEO"): every page now always has a
// description (built-in defaults below when the admin hasn't written one),
// Open Graph site name / locale / image, a canonical without tracking
// parameters, and structured data:
//   Organization + WebSite on the home page,
//   Product (price, stock, rating) on product pages  -> pass `schema`,
//   BlogPosting on journal posts                     -> pass `schema`,
//   BreadcrumbList on every inner page.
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

/* Default descriptions for fixed pages (used when neither the page nor the
   admin's Page SEO provides one). 120-160 characters each. */
const SITE_DESC = 'Prakritik by Sarvpriye Foundation: handmade gifts, hampers, candles and crafts from women-led enterprises, self-help groups and artisans across India.';
const DEFAULT_DESC = {
  '/': SITE_DESC,
  '/shop': 'Shop handmade gifts, hampers, scented candles, chocolates and personalised keepsakes made by women-led enterprises and artisans. Delivery across India.',
  '/about': 'Prakritik by Sarvpriye Foundation connects women entrepreneurs, artisans and self-help groups with people who value craft, quality and responsible buying.',
  '/corporate-orders': 'Curated corporate gifts, festive hampers and employee welcome kits made by women-led enterprises and artisans. Request a quote from Prakritik.',
  '/journal': 'The Gifting Journal by Prakritik: ideas, rituals and simple guides for choosing thoughtful, handmade gifts for every occasion.',
  '/contact': 'Contact Prakritik for help with an order, a gift idea or a bulk requirement. Email, call or WhatsApp us, we reply within one working day.',
  '/faqs': 'Answers to common questions about Prakritik orders, delivery, payments, personalisation, returns and corporate gifting.',
  '/track-order': 'Track your Prakritik order with your order number and the email or phone number you used at checkout.',
};
const DEFAULT_IMAGE = '/images/product-gift-hamper.jpg';

/* Human label for each path segment, for the breadcrumb schema. */
const CRUMB = { shop: 'Shop', about: 'About Prakritik', 'corporate-orders': 'Corporate orders', journal: 'Journal', contact: 'Contact', faqs: 'FAQs', product: 'Shop', 'track-order': 'Track order' };

export function useSeo({ title, description, seo, path, image, schema } = {}) {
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

    const desc = s.description || description || DEFAULT_DESC[p] || globalSeo.defaultDescription || SITE_DESC;
    const origin = (site?.settings?.general?.siteUrl || window.location.origin).replace(/\/$/, '');
    const rawImg = s.ogImage || image || globalSeo.defaultOgImage || DEFAULT_IMAGE;
    const img = rawImg.startsWith('http') ? rawImg : `${origin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`; // social sites need absolute URLs
    const canonical = s.canonical || `${origin}${p}`; // path only: no ?utm / filter params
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
    setMeta('property', 'og:site_name', siteName);
    setMeta('property', 'og:locale', 'en_IN');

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

    // Page-specific schema (Product, BlogPosting...) passed in by the page.
    setJsonLd('page', schema || null);

    // Breadcrumbs for inner pages: Home > Shop > Product name.
    const parts = p.split('?')[0].split('/').filter(Boolean);
    setJsonLd('crumbs', parts.length ? {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        ...parts.map((seg, i) => ({
          '@type': 'ListItem',
          position: i + 2,
          name: i === parts.length - 1 && i > 0 ? (rawTitle || seg) : (CRUMB[seg] || seg),
          item: seg === 'product' ? `${origin}/shop` : `${origin}/${parts.slice(0, i + 1).join('/')}`,
        })),
      ],
    } : null);

    // Organization + WebSite JSON-LD on the home page.
    if (p === '/') {
      const org = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: globalSeo.orgName || siteName,
        url: origin,
        description: SITE_DESC,
        parentOrganization: { '@type': 'Organization', name: 'Sarvpriye Foundation' },
        ...(globalSeo.orgLogo ? { logo: globalSeo.orgLogo } : {}),
        ...(globalSeo.orgPhone ? { telephone: globalSeo.orgPhone } : {}),
        ...(globalSeo.orgEmail ? { email: globalSeo.orgEmail } : {}),
        ...(globalSeo.socialLinks?.length ? { sameAs: globalSeo.socialLinks } : {}),
      };
      setJsonLd('org', org);
      setJsonLd('website', {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: siteName,
        url: origin,
        potentialAction: { '@type': 'SearchAction', target: `${origin}/shop?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
      });
    } else {
      setJsonLd('org', null);
      setJsonLd('website', null);
    }
  }, [title, description, seo, path, image, schema, pathname, site]);
}
