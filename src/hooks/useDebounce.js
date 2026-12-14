// hooks/useDebounce.js
// -----------------------------------------------------------------------------
// Returns `value`, but only after it has stopped changing for `delay` ms.
//
// Used by every search box (client review 2026-12-14: "use debouncing in all
// the search bars"). Typing "candle" fires ONE search after the pause, not six
// (c, ca, can...), so results don't flash "Showing 0 products" mid-word and the
// URL / API isn't hit on every key press.
//
//   const [text, setText] = useState('');
//   const query = useDebounce(text, 300);   // use `query` for the actual search
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';

export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t); // a new key press cancels the pending update
  }, [value, delay]);
  return debounced;
}
