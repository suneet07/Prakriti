// admin/lib/text.js
// Plain text from an HTML string (word counts, fallback descriptions).
// Uses the browser's parser, so entities and tags are handled correctly.
export function textOf(html = '') {
  if (!html) return '';
  // DOMParser builds an inert document: no images load, no handlers run.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}
