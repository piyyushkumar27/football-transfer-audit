import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { useMotionPreferences } from './Motion';
const Portraits = createContext({});
export function PortraitProvider({ children }) {
  const [photos, setPhotos] = useState({});
  useEffect(() => {
    fetch('/data/portraits.json')
      .then((r) => (r.ok ? r.json() : {}))
      .then(setPhotos)
      .catch(() => {});
  }, []);
  return <Portraits.Provider value={photos}>{children}</Portraits.Provider>;
}
export function PlayerPhoto({ id, name, className = '', eager = false }) {
  const photos = useContext(Portraits),
    [failed, setFailed] = useState(false);
  const entry = useMemo(() => {
    if (id && photos[id]) return photos[id];
    const matches = Object.values(photos).filter((p) => p.name === name);
    return matches.length === 1 ? matches[0] : null;
  }, [id, name, photos]);
  useEffect(() => setFailed(false), [entry?.src]);
  return (
    <div className={'player-photo ' + className}>
      {entry?.src && !failed ? (
        <img
          src={entry.src}
          alt={`${entry.name} portrait`}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="portrait-fallback"
          aria-label={`No sourced portrait available for ${name}`}
        >
          {name
            ?.split(' ')
            .map((x) => x[0])
            .slice(0, 2)
            .join('')}
        </span>
      )}
    </div>
  );
}
const deck = [
  { id: 418560, name: 'Erling Haaland', file: '01' },
  { id: 148455, name: 'Mohamed Salah', file: '02' },
  { id: 433177, name: 'Bukayo Saka', file: '03' },
];
export function PhotoDeck() {
  const ref = useRef(null),
    visible = useInView(ref),
    { reduced, compact } = useMotionPreferences();
  const [active, setActive] = useState(0),
    [paused, setPaused] = useState(false),
    [hovered, setHovered] = useState(false),
    [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const f = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => {
    if (reduced || compact || paused || hovered || !visible || hidden) return;
    const t = setInterval(() => setActive((i) => (i + 1) % 3), 3600);
    return () => clearInterval(t);
  }, [reduced, compact, paused, hovered, visible, hidden]);
  return (
    <div
      ref={ref}
      className="photo-deck"
      data-active={active}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="photo-deck-stage">
        {deck.map((p, i) => {
          const slot = (i - active + 3) % 3;
          return (
            <motion.button
              key={p.id}
              className="hero-player-card"
              style={{ zIndex: 3 - slot }}
              aria-label={`View ${p.name} photo card`}
              aria-pressed={slot === 0}
              onClick={() => setActive(i)}
              initial={false}
              animate={{
                x: slot === 0 ? 0 : slot === 1 ? 52 : -36,
                z: slot === 0 ? 60 : -slot * 18,
                y: slot === 0 ? 0 : slot === 1 ? 12 : 22,
                rotateZ: reduced ? 0 : slot === 0 ? -5 : slot === 1 ? 12 : -17,
                rotateY: reduced || compact ? 0 : slot === 0 ? -10 : slot === 1 ? -23 : 18,
                scale: slot === 0 ? 1 : 0.92,
              }}
              transition={{
                duration: reduced ? 0 : 0.8,
                type: 'tween',
                ease: [0.2, 0.7, 0.2, 1],
              }}
            >
              <span className="photo-file">
                SCOUT FILE / {p.file}
                <i>↗</i>
              </span>
              <PlayerPhoto id={p.id} name={p.name} eager />
              <span className="photo-player-name">
                {p.name.split(' ').slice(0, -1).join(' ')}
                <b>{p.name.split(' ').at(-1)}</b>
              </span>
              <span className="photo-card-footer">THE PLAYER. NOT JUST A PRICE.</span>
            </motion.button>
          );
        })}
      </div>
      <div className="photo-deck-controls">
        <button
          aria-label="Previous player photo"
          onClick={() => setActive((i) => (i + 2) % 3)}
        >
          ←
        </button>
        <span>{String(active + 1).padStart(2, '0')} / 03</span>
        <button aria-label="Next player photo" onClick={() => setActive((i) => (i + 1) % 3)}>
          →
        </button>
        <button
          className="photo-pause"
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
        >
          {paused ? 'Play cards' : 'Pause cards'}
        </button>
      </div>
    </div>
  );
}
