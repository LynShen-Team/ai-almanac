// Adapted from React Bits SplitText (https://github.com/DavidHDev/react-bits, commit 8252a56,
// src/content/TextAnimations/SplitText/SplitText.jsx). Copyright (c) 2026 David Haz.
// Licence: MIT + Commons Clause, see LICENSE.md in this folder; it is not covered by the repository's MIT licence.
//
// Changes: kept only the "rise" effect on masked lines with a load trigger; useGSAP replaced by a layout effect with
// gsap.context; no scroll trigger, hover or loop; the text is visible in the server-rendered HTML and is only hidden
// while the hero entrance runs (`play`), so readers without script and crawlers see it as written.
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { SplitText as GSAPSplitText } from 'gsap/SplitText';

export default function SplitText({
  text,
  tag = 'p',
  className = '',
  id,
  play = false,
  delay = 80,
  duration = 0.7,
  ease = 'expo.out',
  onLetterAnimationComplete,
}) {
  const ref = useRef(null);
  const done = useRef(onLetterAnimationComplete);
  done.current = onLetterAnimationComplete;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !play) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      done.current?.();
      return undefined;
    }
    let split;
    const ctx = gsap.context(() => {
      split = new GSAPSplitText(el, { type: 'lines', mask: 'lines', linesClass: 'split-line' });
      gsap.set(el, { opacity: 1 });
      gsap.fromTo(
        split.lines,
        { yPercent: 105 },
        {
          yPercent: 0,
          duration,
          ease,
          stagger: Math.min(delay / 1000, 0.24 / Math.max(1, split.lines.length - 1)),
          onComplete: () => {
            split.revert();
            done.current?.();
          },
        },
      );
    }, el);
    return () => {
      ctx.revert();
      split?.revert();
    };
  }, [text, play, delay, duration, ease]);

  const Tag = tag;
  return (
    <Tag ref={ref} id={id} className={className}>
      {text}
    </Tag>
  );
}
