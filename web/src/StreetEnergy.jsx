import React, { useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { useMotionPreferences } from './Motion';

export default function StreetEnergy() {
  const { reduced, compact } = useMotionPreferences();
  const [paused, setPaused] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  useEffect(() => {
    document.documentElement.dataset.streetMotion = paused || reduced ? 'off' : 'on';
    if (paused || reduced || compact) return;
    let frame;
    const move = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.querySelector('.hero-media');
        if (!el) return;
        const r = el.getBoundingClientRect();
        const inside =
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom;
        el.style.setProperty(
          '--tilt-x',
          inside ? `${(0.5 - (e.clientY - r.top) / r.height) * 5}deg` : '0deg',
        );
        el.style.setProperty(
          '--tilt-y',
          inside ? `${((e.clientX - r.left) / r.width - 0.5) * 7}deg` : '0deg',
        );
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
      const el = document.querySelector('.hero-media');
      el?.style.setProperty('--tilt-x', '0deg');
      el?.style.setProperty('--tilt-y', '0deg');
    };
  }, [paused, reduced, compact]);
  return (
    <>
      <motion.div
        className="street-progress"
        aria-hidden="true"
        style={{ scaleX: reduced ? scrollYProgress : progress }}
      />
      <div className="street-ticker">
        <div
          className="street-ticker-window"
          aria-label="Real fees. Big questions. Football, under review."
        >
          <div className="street-ticker-track" aria-hidden="true">
            {[0, 1].map((i) => (
              <span key={i}>
                REAL FEES <b>✳</b> BIG QUESTIONS <b>↗</b> FOOTBALL, UNDER REVIEW <b>✳</b> NO
                HYPE. JUST THE NUMBERS. <b>↗</b>{' '}
              </span>
            ))}
          </div>
        </div>
        <button
          className="street-motion-toggle"
          aria-pressed={paused || reduced}
          disabled={reduced}
          onClick={() => setPaused((v) => !v)}
        >
          {reduced ? 'REDUCED MOTION' : paused ? 'PLAY FX ↗' : 'PAUSE FX Ⅱ'}
        </button>
      </div>
    </>
  );
}
