// context/SiteContext.jsx
// -----------------------------------------------------------------------------
// Loads the admin-managed storefront bundle once:
//   GET /api/site    settings (branding, header/footer, contact, SEO, promo),
//                    menus, banners, partners, team, fixed-page SEO
//   GET /api/config  pricing/shipping/GST rules, payment flags, googleClientId
//
// Every storefront component can call useSite() and safely fall back to its
// built-in static defaults while loading or when running without the server.
// Also injects custom SEO head/body/footer snippets and favicon when set.
// -----------------------------------------------------------------------------
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { DEFAULT_RULES } from '../lib/pricing.js';

const SiteContext = createContext({
  site: null,
  config: null,
  rules: DEFAULT_RULES,
  loaded: false,
});

/* Inject raw HTML snippets (analytics / meta tags) once into head or body. */
function injectSnippet(html, target, marker) {
  if (!html || !target || document.querySelector(`[data-prk-inject="${marker}"]`)) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  const frag = tpl.content;
  // Re-create <script> tags so the browser actually executes them.
  frag.querySelectorAll('script').forEach((old) => {
    const s = document.createElement('script');
    for (const a of old.attributes) s.setAttribute(a.name, a.value);
    s.textContent = old.textContent;
    s.dataset.prkInject = marker;
    old.replaceWith(s);
  });
  const wrap = document.createElement('span');
  wrap.dataset.prkInject = marker;
  wrap.style.display = 'none';
  target.appendChild(wrap);
  target.appendChild(frag);
}

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const [config, setConfig] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      api('/site').catch(() => null),
      api('/config').catch(() => null),
    ]).then(([s, c]) => {
      if (!live) return;
      if (s) setSite(s);
      if (c) setConfig(c);
      setLoaded(true);
    });
    return () => { live = false; };
  }, []);

  // Apply favicon and custom SEO code snippets once site settings arrive.
  useEffect(() => {
    if (!site?.settings) return;
    const { branding, seo } = site.settings;
    if (branding?.favicon) {
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = branding.favicon;
    }
    if (seo?.headCode) injectSnippet(seo.headCode, document.head, 'head');
    if (seo?.bodyCode) injectSnippet(seo.bodyCode, document.body, 'body');
    if (seo?.footerCode) injectSnippet(seo.footerCode, document.body, 'footer');
  }, [site]);

  const value = useMemo(() => ({
    site,
    config,
    rules: { ...DEFAULT_RULES, ...(config?.rules || {}) },
    loaded,
  }), [site, config, loaded]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
