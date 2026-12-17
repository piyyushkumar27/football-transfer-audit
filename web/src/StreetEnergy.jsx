import React, { useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { useMotionPreferences } from './Motion';
import { EFFECT_MODES } from './effects-policy';

export default function StreetEnergy() {
  const { reduced, compact, effectsMode, setEffectsMode, systemReduced } =
    useMotionPreferences();
  const [paused, setPaused] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  useEffect(() => {
    document.documentElement.dataset.streetMotion = paused || reduced ? 'off' : 'on';
    document.documentElement.dataset.effectsMode = effectsMode;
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
  }, [paused, reduced, compact, effectsMode]);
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
        <label className="street-effects-control">
          <span>FX MODE</span>
          <select
            aria-label="Effects mode"
            value={effectsMode}
            onChange={(event) => setEffectsMode(event.target.value)}
            aria-describedby="effects-mode-help"
          >
            {EFFECT_MODES.map((mode) => (
              <option key={mode} value={mode} disabled={mode === 'full' && systemReduced}>
                {mode[0].toUpperCase() + mode.slice(1)}
              </option>
            ))}
          </select>
          <span className="sr-only" id="effects-mode-help">
            {systemReduced
              ? 'Full effects are disabled while your device requests reduced motion.'
              : 'Full includes optional animation. Reduced removes continuous effects. Off removes decorative effects.'}
          </span>
        </label>
        <button
          className="street-motion-toggle"
          aria-pressed={paused || reduced}
          disabled={reduced}
          onClick={() => setPaused((v) => !v)}
        >
          {effectsMode === 'reduced'
            ? 'REDUCED MOTION'
            : effectsMode === 'off'
              ? 'FX OFF'
              : paused
                ? 'PLAY FX ↗'
                : 'PAUSE FX Ⅱ'}
        </button>
      </div>
    </>
  );
}
