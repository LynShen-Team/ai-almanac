// Adapted from React Bits CountUp (https://github.com/DavidHDev/react-bits, commit 8252a56,
// src/content/TextAnimations/CountUp/CountUp.jsx). Copyright (c) 2026 David Haz.
// Licence: MIT + Commons Clause, see LICENSE.md in this folder; it is not covered by the repository's MIT licence.
//
// Changes: kept only the "count" mode with the easeOut curve; driven by a GSAP tween instead of motion/react; the
// final figure is in the server-rendered HTML and is what readers without script, under reduced motion, or after the
// entrance window see.
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

export default function CountUp({ to, from = 0, duration = 1, delay = 0, play = false, className = '', separator = '' }) {
  const ref = useRef(null);
  const format = (v) => {
    const s = String(Math.round(v));
    return separator ? s.replace(/\B(?=(\d{3})+(?!\d))/g, separator) : s;
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !play || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const state = { v: from };
    el.textContent = format(from);
    const tween = gsap.to(state, {
      v: to,
      duration,
      delay,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = format(state.v);
      },
      onComplete: () => {
        el.textContent = format(to);
      },
    });
    return () => {
      tween.kill();
      el.textContent = format(to);
    };
  }, [to, from, duration, delay, play]);

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {format(to)}
    </span>
  );
}
