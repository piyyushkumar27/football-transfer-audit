import React, { useEffect } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { useMotionPreferences } from './Motion';
import { subscribeMotionFrame } from './motion-runtime';

export default function StreetEnergy() {
  const { reduced, compact, effectsMode } = useMotionPreferences();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  useEffect(() => {
    document.documentElement.dataset.streetMotion = reduced ? 'off' : 'on';
    document.documentElement.dataset.effectsMode = effectsMode;
    if (reduced || compact) return;
    let cancelFrame = null;
    let pointer = null;
    const renderTilt = () => {
      cancelFrame = null;
      const el = document.querySelector('.hero-media');
      if (!el || !pointer) return;
      const r = el.getBoundingClientRect();
      const inside =
        pointer.x >= r.left &&
        pointer.x <= r.right &&
        pointer.y >= r.top &&
        pointer.y <= r.bottom;
      el.style.setProperty(
        '--tilt-x',
        inside ? `${(0.5 - (pointer.y - r.top) / r.height) * 5}deg` : '0deg',
      );
      el.style.setProperty(
        '--tilt-y',
        inside ? `${((pointer.x - r.left) / r.width - 0.5) * 7}deg` : '0deg',
      );
    };
    const move = (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      if (!cancelFrame) {
        const cancel = subscribeMotionFrame(() => {
          cancel();
          renderTilt();
        });
        cancelFrame = cancel;
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelFrame?.();
      const el = document.querySelector('.hero-media');
      el?.style.setProperty('--tilt-x', '0deg');
      el?.style.setProperty('--tilt-y', '0deg');
    };
  }, [reduced, compact, effectsMode]);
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
      </div>
    </>
  );
}
