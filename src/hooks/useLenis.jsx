// hooks/useLenis.jsx
// -----------------------------------------------------------------------------
// Lenis smooth scrolling, wired up once for the whole app.
//
// Why a Provider + hook?
//  - Lenis must be created ONCE (one requestAnimationFrame loop).
//  - Some components need it: the navbar uses lenis.scrollTo() for anchor
//    links and hides itself on scroll-down; the marquee reads scroll velocity.
//  - So we create it in <SmoothScrollProvider> and expose it via useLenis().
//
// Accessibility: if the user has "reduce motion" turned on in their OS, we
// skip Lenis entirely and keep plain native scrolling.
// -----------------------------------------------------------------------------
import { createContext, useContext, useEffect, useState } from 'react';
import Lenis from 'lenis';

const LenisContext = createContext(null);

export function SmoothScrollProvider({ children }) {
  // Keep the instance in state so consumers re-render once it exists.
  const [lenis, setLenis] = useState(null);

  useEffect(() => {
    // Respect the OS-level reduced motion preference.
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return undefined;

    const instance = new Lenis({
      duration: 1.15, // how long a wheel "glide" lasts (seconds)
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // expo-out
      smoothWheel: true, // smooth mouse wheel / trackpad
      // Touch devices keep native momentum scrolling (feels right on phones).
    });

    // Lenis needs to be ticked every animation frame.
    let rafId;
    const raf = (time) => {
      instance.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    setLenis(instance);

    // Cleanup on unmount (also runs twice in React StrictMode dev — that's fine).
    return () => {
      cancelAnimationFrame(rafId);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

/**
 * useLenis() — returns the Lenis instance, or null when smooth scroll is off
 * (reduced motion) or not ready yet. ALWAYS null-check before using it.
 */
export function useLenis() {
  return useContext(LenisContext);
}

/**
 * useLenisScroll(callback) — subscribe to every Lenis scroll event.
 * The callback receives the Lenis instance (velocity, direction, scroll, ...).
 * Falls back to window "scroll" events when Lenis is off.
 */
export function useLenisScroll(callback) {
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.on('scroll', callback);
      return () => lenis.off('scroll', callback);
    }
    // Fallback: native scroll. We fake the fields the callback uses.
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      callback({ scroll: y, velocity: 0, direction: y > last ? 1 : -1 });
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [lenis, callback]);
}
