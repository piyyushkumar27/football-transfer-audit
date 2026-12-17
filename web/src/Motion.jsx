import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  defaultEffectsMode,
  effectiveEffectsMode,
  normalizeEffectsMode,
} from './effects-policy';
import { subscribeMotionFrame } from './motion-runtime';
import { deviceConstraints } from './motion-policy';
import {
  motion,
  useInView,
  useReducedMotion,
  animate,
  useMotionValue,
  useTransform,
} from 'framer-motion';
function readMotionToken(name, fallback) {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
export function motionDuration(name, fallback) {
  const value = readMotionToken(name, `${fallback}s`);
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return fallback;
  return value.endsWith('ms') ? parsed / 1000 : parsed;
}
export function motionLength(name, fallback) {
  const value = readMotionToken(name, `${fallback}px`);
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
export function motionEasing(name, fallback) {
  const value = readMotionToken(name, fallback);
  const bezier = value.match(/^cubic-bezier\(([^)]+)\)$/);
  if (!bezier) return value;
  const points = bezier[1].split(',').map((point) => Number.parseFloat(point.trim()));
  return points.length === 4 && points.every(Number.isFinite) ? points : fallback;
}
export function useSharedInterval(callback, intervalMs, enabled = true) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  useEffect(() => {
    if (!enabled || intervalMs <= 0) return undefined;
    let elapsed = 0;
    return subscribeMotionFrame((_, delta) => {
      elapsed += delta;
      if (elapsed >= intervalMs) {
        elapsed %= intervalMs;
        callbackRef.current();
      }
    });
  }, [enabled, intervalMs]);
}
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
function readDeviceProfile() {
  const connection =
    navigator.connection ?? navigator.mozConnection ?? navigator.webkitConnection;
  return deviceConstraints({
    width: window.innerWidth,
    deviceMemory: navigator.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    saveData: connection?.saveData,
    effectiveType: connection?.effectiveType,
  });
}
export function useDeviceProfile() {
  const [profile, setProfile] = useState(readDeviceProfile);
  useEffect(() => {
    const connection =
      navigator.connection ?? navigator.mozConnection ?? navigator.webkitConnection;
    const update = () => {
      const next = readDeviceProfile();
      setProfile((current) =>
        Object.keys(next).every((key) => next[key] === current[key]) ? current : next,
      );
    };
    window.addEventListener('resize', update, { passive: true });
    connection?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      connection?.removeEventListener?.('change', update);
    };
  }, []);
  return profile;
}
const EffectsModeContext = createContext({
  selectedMode: 'full',
  systemReduced: null,
  setMode: () => {},
});
function readSavedEffectsMode() {
  try {
    const saved = window.localStorage.getItem('effects-mode');
    if (['full', 'reduced', 'off'].includes(saved)) return saved;
    const legacy = window.localStorage.getItem('motion-off');
    if (legacy === 'true') return 'off';
    if (legacy === 'false') return 'full';
  } catch {
    // A browser without storage still gets the adaptive session default.
  }
  return null;
}
export function EffectsModeProvider({ children }) {
  const systemReduced = useMedia('(prefers-reduced-motion: reduce)');
  const deviceProfile = useDeviceProfile();
  const [preference, setPreference] = useState(readSavedEffectsMode);
  const selectedMode =
    preference ??
    defaultEffectsMode({
      systemReduced,
      lowPower: deviceProfile.lowPower,
    });
  const mode = effectiveEffectsMode(selectedMode, systemReduced);
  const setMode = (value) => {
    const next = normalizeEffectsMode(value);
    setPreference(next);
    try {
      window.localStorage.setItem('effects-mode', next);
      window.localStorage.setItem('motion-off', String(next === 'off'));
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
  const deviceProfile = useDeviceProfile();
  return {
    reduced: effectsMode !== 'full',
    compact: deviceProfile.compact,
    lowPower: deviceProfile.lowPower,
    deviceProfile,
    effectsMode,
    systemReduced,
    setEffectsMode: effects.setMode,
  };
}
export function Reveal({ children, className = '', direction = 'center', ...props }) {
  const { reduced, compact } = useMotionPreferences();
  const distanceY = motionLength('--motion-distance-scroll', 20);
  const distanceX = motionLength('--motion-distance-scroll-x', 30);
  const easing = motionEasing('--motion-ease-out', 'cubic-bezier(0, 0, 0.2, 1)');
  const offset =
    direction === 'left'
      ? { opacity: 0, x: -distanceX }
      : direction === 'right'
        ? { opacity: 0, x: distanceX }
        : { opacity: 0, y: distanceY };
  return (
    <motion.article
      {...props}
      className={className}
      layout={reduced || compact ? false : 'position'}
      initial={reduced || compact ? false : offset}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        duration: reduced || compact ? 0 : motionDuration('--motion-duration-scroll', 0.6),
        ease: easing,
        layout: { duration: motionDuration('--motion-duration-base', 0.24) },
      }}
    >
      {children}
    </motion.article>
  );
}
export function AnimatedNumber({ value, format }) {
  const countDuration = motionDuration('--motion-duration-count', 0.95);
  const ref = useRef(null),
    seen = useInView(ref, { once: true, amount: 0.2 });
  const { reduced } = useMotionPreferences();
  const n = useMotionValue(reduced ? (value ?? 0) : 0);
  const f = useRef(format);
  f.current = format;
  const text = useTransform(n, (v) => f.current(v));
  useEffect(() => {
    if (value == null || !seen) return;
    const control = animate(n, value, {
      duration: reduced ? 0 : countDuration,
      ease: 'easeOut',
    });
    return () => control.stop();
  }, [value, reduced, seen, n, countDuration]);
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
  const flipDuration = motionDuration('--motion-duration-flip', 0.58);
  const emphasizedEase = motionEasing(
    '--motion-ease-emphasized',
    'cubic-bezier(0.22, 0.8, 0.2, 1)',
  );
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
        transition={{ duration: reduced ? 0 : flipDuration, ease: emphasizedEase }}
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
