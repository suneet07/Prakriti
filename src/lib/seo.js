// lib/seo.js
// -----------------------------------------------------------------------------
// SEO rules shared by the admin panel (live score while typing) and the
// server (SEO Engine dashboard, audits). One place, so the score an editor sees
// in the form is exactly the score the dashboard reports.
//
// Every product, blog post, CMS page, category and fixed page carries the same
// "seo" block (SEO_FIELDS). Empty fields fall back to sensible defaults
// (resolveSeo), so nothing has to be filled in for a page to be indexable.
// -----------------------------------------------------------------------------

/* The fields of one SEO block, with their empty values. */
export const SEO_FIELDS = {
  title: '',              // <title> and search result headline (ideal 45-60 characters)
  description: '',        // meta description (ideal 120-160 characters)
  focusKeyword: '',       // the one phrase this page should rank for
  secondaryKeywords: '',  // comma separated
  metaKeywords: '',       // comma separated (ignored by Google, used by some engines)
  canonical: '',          // full URL; empty = the page's own URL
  index: true,            // allow search engines to index
  follow: true,           // follow links on the page
  ogTitle: '',
  ogDescription: '',
  ogImage: '',
  twitterTitle: '',
  twitterDescription: '',
  twitterImage: '',
  schemaType: '',         // e.g. Product, Article, WebPage, Organization ('' = automatic)
  sitemapPriority: '',    // 0.0 - 1.0 ('' = default from SEO settings)
  changeFreq: '',         // always | hourly | daily | weekly | monthly | yearly | never ('' = auto)
  customSchema: '',       // extra JSON-LD, pasted as-is
};

export const CHANGE_FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];
export const SCHEMA_TYPES = ['WebPage', 'Product', 'Article', 'BlogPosting', 'CollectionPage', 'AboutPage', 'ContactPage', 'FAQPage', 'Organization'];

export const TITLE_RANGE = [45, 60];
export const DESC_RANGE = [120, 160];

/** Copy only known SEO fields from untrusted input, trimmed to sane lengths. */
export function cleanSeo(input = {}) {
  const out = {};
  for (const [k, empty] of Object.entries(SEO_FIELDS)) {
    const v = input?.[k];
    if (typeof empty === 'boolean') out[k] = v === undefined ? empty : v === true || v === 'true';
    else out[k] = typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, k === 'customSchema' ? 8000 : 400) : '';
  }
  return out;
}

const has = (hay, needle) => !!needle && String(hay || '').toLowerCase().includes(String(needle).toLowerCase());
const validUrl = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };

/**
 * Score one page's SEO from 0 to 100.
 *   seo       the page's SEO block (may be partly empty)
 *   fallback  { title, description, image } used when the SEO fields are empty
 * Returns { score, title, description, checks: [{ ok, label, weight }] }.
 */
export function scoreSeo(seo = {}, fallback = {}) {
  const title = (seo.title || fallback.title || '').trim();
  const description = (seo.description || fallback.description || '').trim();
  const kw = (seo.focusKeyword || '').trim();
  let schemaOk = true;
  if (seo.customSchema) { try { JSON.parse(seo.customSchema); } catch { schemaOk = false; } }

  const checks = [
    { weight: 20, ok: title.length >= TITLE_RANGE[0] && title.length <= TITLE_RANGE[1], label: `Title length ${title.length}, ideal ${TITLE_RANGE[0]}-${TITLE_RANGE[1]}` },
    { weight: 20, ok: description.length >= DESC_RANGE[0] && description.length <= DESC_RANGE[1], label: `Description length ${description.length}, ideal ${DESC_RANGE[0]}-${DESC_RANGE[1]}` },
    { weight: 12, ok: !!kw, label: kw ? 'Focus keyword set' : 'Focus keyword missing' },
    { weight: 12, ok: !kw || has(title, kw), label: 'Focus keyword in title' },
    { weight: 10, ok: !kw || has(description, kw), label: 'Focus keyword in description' },
    { weight: 8, ok: !seo.canonical || validUrl(seo.canonical), label: 'Canonical URL valid or automatic' },
    { weight: 8, ok: !!(seo.ogImage || fallback.image), label: 'Social share image' },
    { weight: 5, ok: seo.index !== false, label: 'Search engines may index this page' },
    { weight: 5, ok: schemaOk, label: seo.customSchema ? 'Custom JSON-LD is valid JSON' : 'Schema enabled' },
  ];
  const total = checks.reduce((s, c) => s + c.weight, 0);
  const got = checks.reduce((s, c) => s + (c.ok ? c.weight : 0), 0);
  return { score: Math.round((got / total) * 100), title, description, checks };
}

/** Score band for colouring: good (80+), ok (50+), poor. */
export const scoreBand = (n) => (n >= 80 ? 'good' : n >= 50 ? 'ok' : 'poor');
