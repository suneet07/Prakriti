// server/src/lib/html.js
// -----------------------------------------------------------------------------
// Rich text from the admin editor (blog posts, CMS pages, product text) is
// HTML. Before it is saved, it is cleaned here so only safe formatting tags
// survive: no <script>, no inline event handlers, no javascript: links.
// Even a trusted staff account could paste something nasty from elsewhere.
// -----------------------------------------------------------------------------
import sanitize from 'sanitize-html';

const OPTIONS = {
  allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  // External links open safely in a new tab.
  transformTags: {
    a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, ...(/^https?:/.test(attribs.href || '') ? { target: '_blank', rel: 'noopener noreferrer' } : {}) } }),
    img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
  },
};

/** Clean editor HTML (max 200 KB). Relative /uploads/ image paths are allowed. */
export function cleanHtml(html) {
  const raw = typeof html === 'string' ? html.slice(0, 200_000) : '';
  return sanitize(raw.replace(/src="\/uploads\//g, 'src="https://local.invalid/uploads/'), OPTIONS)
    .replace(/https:\/\/local\.invalid\/uploads\//g, '/uploads/');
}

/** Plain text from HTML (for excerpts, word counts, SEO fallbacks). */
export const textOf = (html) => sanitize(String(html || ''), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
