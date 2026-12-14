// lib/focus.js
// -----------------------------------------------------------------------------
// Keeps the subject of a photo in view when it is cropped (object-fit: cover).
//
// Client review 2026-12-14: "fix the half cut lamp and check any other images".
// Most product photos are landscape but sit in tall 4:5 cards, so a centred
// crop cut subjects in half. data/imageFocus.json holds an object-position for
// each photo in /public/images, worked out from where the subject is (edges +
// colour contrast). x is tuned for tall boxes, y for wide boxes.
//
// Use:  <img src={p.img} style={focus(p.img)} />
// Photos not in the list (e.g. uploaded in admin) stay centred.
// To fix one photo by hand, edit its entry in imageFocus.json ("x% y%").
// -----------------------------------------------------------------------------
import FOCUS from '../data/imageFocus.json';

export const focus = (src) => {
  if (!src) return undefined;
  const key = String(src).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  return FOCUS[key] ? { objectPosition: FOCUS[key] } : undefined;
};
