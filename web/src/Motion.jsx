import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { effectiveEffectsMode } from './effects-policy';
import {
  motion,
  useInView,
  useReducedMotion,
  animate,
  useMotionValue,
  useTransform,
} from 'framer-motion';
export function useMedia(query) {
  const [v, setV] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const update = () => setV(m.matches);
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, [query]);
  return v;
}
const EffectsModeContext = createContext({
  selectedMode: 'full',
  systemReduced: null,
  setMode: () => {},
});
function readSavedMotionOff() {
  try {
    const saved = window.localStorage.getItem('motion-off');
    if (saved === 'true' || saved === 'false') return saved === 'true';
    // Preserve an earlier explicit Off choice; old Full/Reduced choices default to auto.
    return window.localStorage.getItem('effects-mode') === 'off';
  } catch {
    return false;
  }
}
export function EffectsModeProvider({ children }) {
  const systemReduced = useMedia('(prefers-reduced-motion: reduce)');
  const [motionOff, setMotionOff] = useState(readSavedMotionOff);
  const selectedMode = motionOff ? 'off' : 'full';
  const mode = effectiveEffectsMode(selectedMode, systemReduced);
  const setMode = (value) => {
    const nextOff = value === true || value === 'off';
    setMotionOff(nextOff);
    try {
      window.localStorage.setItem('motion-off', String(nextOff));
    } catch {
      // The preference still applies for this session when storage is unavailable.
    }
  };
  useEffect(() => {
    document.documentElement.dataset.effectsMode = mode;
    document.documentElement.dataset.motion = mode === 'full' ? 'on' : 'off';
  }, [mode]);
  return (
    <EffectsModeContext.Provider value={{ selectedMode, systemReduced, setMode }}>
      {children}
    </EffectsModeContext.Provider>
  );
}
export function useMotionPreferences() {
  const setting = useReducedMotion();
  const media = useMedia('(prefers-reduced-motion: reduce)');
  const effects = useContext(EffectsModeContext);
  const systemReduced = effects.systemReduced ?? setting ?? media;
  const effectsMode = effectiveEffectsMode(effects.selectedMode, systemReduced);
  return {
    reduced: effectsMode !== 'full',
    compact: useMedia('(max-width: 768px)'),
    effectsMode,
    systemReduced,
    setEffectsMode: effects.setMode,
  };
}
export function Reveal({ children, className = '', ...props }) {
  const { reduced, compact } = useMotionPreferences();
  return (
    <motion.article
      {...props}
      className={className}
      layout={reduced || compact ? false : 'position'}
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={{
        duration: reduced ? 0 : 0.42,
        ease: [0.2, 0.7, 0.2, 1],
        layout: { duration: 0.25 },
      }}
    >
      {children}
    </motion.article>
  );
}
export function AnimatedNumber({ value, format }) {
  const ref = useRef(null),
    seen = useInView(ref, { once: true, amount: 0.2 });
  const { reduced } = useMotionPreferences();
  const n = useMotionValue(reduced ? (value ?? 0) : 0);
  const f = useRef(format);
  f.current = format;
  const text = useTransform(n, (v) => f.current(v));
  useEffect(() => {
    if (value == null || !seen) return;
    const control = animate(n, value, { duration: reduced ? 0 : 0.95, ease: 'easeOut' });
    return () => control.stop();
  }, [value, reduced, seen, n]);
  return (
    <strong ref={ref} data-final={value == null ? 'N/A' : format(value)}>
      <span className="sr-only">{value == null ? 'N/A' : format(value)}</span>
      {value == null ? (
        <span aria-hidden="true">N/A</span>
      ) : reduced ? (
        <span aria-hidden="true">{format(value)}</span>
      ) : (
        <motion.span aria-hidden="true">{text}</motion.span>
      )}
    </strong>
  );
}
export function PlayerFlipCard({ children, back, ...props }) {
  const [flipped, setFlipped] = useState(false);
  const frontButton = useRef(null),
    backButton = useRef(null),
    wasFlipped = useRef(false);
  useEffect(() => {
    if (flipped) backButton.current?.focus({ preventScroll: true });
    else if (wasFlipped.current) frontButton.current?.focus({ preventScroll: true });
    wasFlipped.current = flipped;
  }, [flipped]);
  const { reduced } = useMotionPreferences();
  return (
    <Reveal
      {...props}
      className={(props.className ?? '') + ' flip-card'}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && flipped) setFlipped(false);
      }}
      data-flipped={flipped}
      data-reduced={reduced}
    >
      <motion.div
        className="flip-inner"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: reduced ? 0 : 0.58, ease: [0.22, 0.8, 0.2, 1] }}
      >
        <div
          className="flip-face flip-front"
          aria-hidden={flipped}
          inert={flipped ? true : undefined}
        >
          {children}
          <button
            ref={frontButton}
            className="card-detail flip-trigger"
            aria-expanded={flipped}
            onClick={() => setFlipped(true)}
          >
            Audit the inputs <span>↻</span>
          </button>
        </div>
        <div
          className="flip-face flip-back"
          aria-hidden={!flipped}
          inert={!flipped ? true : undefined}
        >
          {back}
          <button
            ref={backButton}
            className="card-detail flip-trigger"
            onClick={() => setFlipped(false)}
          >
            Back to the value gap <span>↶</span>
          </button>
        </div>
      </motion.div>
    </Reveal>
  );
}
