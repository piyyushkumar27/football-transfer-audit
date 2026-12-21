import React, {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  motion,
  AnimatePresence,
  useInView,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'framer-motion';
import { ArrowUpRight, ArrowRight, Check, Download, Share2, X, RotateCcw } from 'lucide-react';
import {
  money,
  integer,
  shortClub,
  seasonLabel,
  januaryCandidates,
  aggregateClubs,
} from './analytics';
import { Reveal, useMotionPreferences, useSharedInterval, motionDuration } from './Motion';
import { assetUrl } from './asset-url';
import { supportsWebGL2 } from './webgl-support';
import { portfolio } from './portfolio';
import { PlayerPhoto } from './PlayerPhotos';
import ClubBadge from './ClubBadge';
import {
  BUDGET,
  gradeSquad,
  parseSquad,
  emailDraft,
  seasonRace,
  aboveModelTotal,
} from './wow-logic';
import './wow.css';
const GalaxyScene = lazy(() => import('./GalaxyScene'));
const CinemaScene = lazy(() => import('./CinemaScene'));
const choices = [
  ['director', '01', 'The director'],
  ['analyst', '02', 'Sign Piyush'],
  ['battle', '03', 'Player battle'],
  ['time', '04', 'Time machine'],
  ['galaxy', '05', 'Transfer galaxy'],
  ['story', '06', 'The story'],
  ['rain', '07', 'Money under review'],
];
function Hint({ children }) {
  return <p className="wow-hint">{children}</p>;
}
function useResource(path) {
  const [data, setData] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    fetch(assetUrl(path))
      .then((r) => {
        if (!r.ok) throw new Error('Dataset could not be loaded.');
        return r.json();
      })
      .then((x) => {
        if (alive) setData(x);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [path]);
  return { data, error };
}
class Boundary extends Component {
  constructor(p) {
    super(p);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onLost();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function useVisible() {
  const ref = useRef(null),
    seen = useInView(ref, { margin: '80px' }),
    [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const f = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return [ref, seen && visible];
}
export function Confetti({ active }) {
  const { reduced, compact } = useMotionPreferences();
  return active && !reduced ? (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: compact ? 12 : 35 }, (_, i) => (
        <motion.i
          key={i}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{
            y: '105vh',
            x: Math.sin(i * 3) * 140,
            rotate: i * 61,
            opacity: [1, 1, 0],
          }}
          transition={{ duration: 2.2 + (i % 4) * 0.2, ease: 'easeIn', delay: (i % 6) * 0.05 }}
          style={{
            left: `${(i * 29) % 100}%`,
            background: i % 3 === 0 ? '#f0f5e7' : '#dd5738',
          }}
        />
      ))}
    </div>
  ) : null;
}
function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
async function resultImage(picks, pool, result) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 900;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f0e8';
  x.fillRect(0, 0, 1200, 900);
  x.strokeStyle = '#ded8ce';
  for (let i = 0; i < 1200; i += 50) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i, 900);
    x.stroke();
  }
  x.fillStyle = '#dd5738';
  x.fillRect(55, 55, 12, 52);
  x.font = 'bold 24px Arial';
  x.fillText('TRANSFER AUDIT / THE DIRECTOR', 87, 90);
  x.font = 'bold 98px Arial';
  x.fillText(result.grade.toUpperCase(), 55, 225, 1090);
  x.fillStyle = '#203848';
  x.font = '28px Arial';
  x.fillText(`€100M CHALLENGE   /   ${money(result.cost, 2)} PROPOSED FEES`, 55, 285);
  picks.forEach((p, i) => {
    const r = pool.find((r) => r.player_id === p.id);
    x.fillStyle = '#e6e0d5';
    x.fillRect(55, 335 + i * 105, 1090, 85);
    x.fillStyle = '#203848';
    x.font = 'bold 30px Arial';
    x.fillText(r.player_name, 80, 390 + i * 105, 740);
    x.fillStyle = '#dd5738';
    x.fillText(money(p.offer, 2), 930, 390 + i * 105);
  });
  x.font = '24px Arial';
  x.fillStyle = '#dd5738';
  x.fillText(
    `MODEL VALUE ${money(result.value, 2)}  /  VALUE GAP ${result.score.toFixed(1)}`,
    55,
    720,
  );
  x.fillStyle = '#6c7478';
  x.font = '20px Arial';
  x.fillText(
    'Historical January 2025. Proposed fees, not asking prices. Heuristic grade.',
    55,
    790,
  );
  x.fillText('Not a prediction of sporting success. Built by Piyush.', 55, 827);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
function Director({ data }) {
  const initial = useMemo(
    () => parseSquad(new URLSearchParams(location.search).get('director'), data.january),
    [data],
  );
  const [picks, setPicks] = useState(initial),
    [search, setSearch] = useState(''),
    [ceiling, setCeiling] = useState(30),
    [limit, setLimit] = useState(12),
    [submitted, setSubmitted] = useState(initial.length === 3),
    [message, setMessage] = useState('');
  const result = gradeSquad(picks, data.january),
    spent = picks.reduce((s, p) => s + p.offer, 0),
    rows = januaryCandidates(data.january, { budget: ceiling, maxAge: 50, search });
  function update(next) {
    setPicks(next);
    setSubmitted(false);
    setMessage('');
  }
  async function share(kind) {
    if (!result.valid) return;
    try {
      if (kind === 'png') {
        const b = await resultImage(picks, data.january, result);
        if (!b) throw new Error('Image creation failed.');
        saveBlob(b, 'transfer-audit-director.png');
        setMessage('Result card downloaded.');
      } else {
        const u = new URL(location.href);
        u.search = '';
        u.searchParams.set('director', JSON.stringify(picks));
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(u.href);
          setMessage('Share link copied.');
        } else {
          setMessage(u.href);
        }
      }
    } catch (e) {
      setMessage('Could not share automatically. Download the PNG card instead.');
    }
  }
  return (
    <section aria-label="Director challenge">
      <div className="experience-title">
        <span className="eyebrow">YOUR CLUB. YOUR CALL.</span>
        <h2>
          €100 MILLION.
          <br />
          <span>THREE DECISIONS.</span>
        </h2>
        <p>
          Step into the sporting director’s office. Set proposed fees, sign three different
          players and see how your deals compare with the frozen model.
        </p>
      </div>
      <div className="director-layout">
        <div>
          <div className="toolbar">
            <label className="search">
              <span className="sr-only">Director player search</span>
              <input
                aria-label="Director player search"
                placeholder="Search the scouting pool…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLimit(12);
                }}
              />
            </label>
            <label className="wow-select">
              Prior value ceiling{' '}
              <select
                aria-label="Director prior value ceiling"
                value={ceiling}
                onChange={(e) => {
                  setCeiling(+e.target.value);
                  setLimit(12);
                }}
              >
                {[5, 10, 20, 30, 50, 100, 250].map((v) => (
                  <option key={v} value={v}>
                    €{v}M
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="draft-pool">
            {rows.slice(0, limit).map((p) => (
              <button
                key={p.player_id}
                className="draft-player"
                disabled={picks.length >= 3 || picks.some((x) => x.id === p.player_id)}
                onClick={() =>
                  update([
                    ...picks,
                    {
                      id: p.player_id,
                      offer: Math.max(
                        100000,
                        Math.round(p.previous_value_eur / 100000) * 100000,
                      ),
                    },
                  ])
                }
              >
                <PlayerPhoto id={p.player_id} name={p.player_name} className="draft-initial" />
                <span>
                  <b>{p.player_name}</b>
                  <small>Earlier estimate {money(p.previous_value_eur, 2)}</small>
                  <small>Model {money(p.predicted_value_eur, 2)}</small>
                </span>
                <span className="draft-add">
                  {picks.some((x) => x.id === p.player_id) ? '✓' : '+'}
                </span>
              </button>
            ))}
          </div>
          {!rows.length && <Hint>No profiles match. Try another name or ceiling.</Hint>}
          {rows.length > limit && (
            <button className="load-more" onClick={() => setLimit(limit + 12)}>
              More scouting profiles <ArrowRight size={14} />
            </button>
          )}
        </div>
        <aside className="director-board">
          <div className="board-heading">
            <span>THE BOARDROOM</span>
            <span>01 JAN 2025</span>
          </div>
          <div className={'budget-remaining ' + (spent > BUDGET ? 'warm' : '')}>
            {money(BUDGET - spent, 2)}
            <small>BUDGET REMAINING · FEES ONLY</small>
          </div>
          <div className="budget-track">
            <i style={{ width: `${Math.min(100, (100 * spent) / BUDGET)}%` }} />
          </div>
          {[0, 1, 2].map((i) => {
            const pick = picks[i],
              player = data.january.find((p) => p.player_id === pick?.id);
            return (
              <div className={'squad-slot ' + (pick ? 'filled' : '')} key={i}>
                {pick ? (
                  <>
                    <div>
                      <b>{player.player_name}</b>
                      <button
                        aria-label={`Remove ${player.player_name} from squad`}
                        onClick={() => update(picks.filter((_, j) => i !== j))}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <label>
                      Proposed fee (€M)
                      <input
                        aria-label={`Offer for ${player.player_name} in millions`}
                        type="number"
                        min="0.1"
                        max="100"
                        step="0.1"
                        value={pick.offer / 1e6}
                        onChange={(e) =>
                          update(
                            picks.map((p, j) =>
                              j === i
                                ? { ...p, offer: Math.round(Number(e.target.value) * 1e6) }
                                : p,
                            ),
                          )
                        }
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <span>0{i + 1}</span>
                    <span>Your next signing</span>
                    <span>+</span>
                  </>
                )}
              </div>
            );
          })}
          <p className="small-muted" aria-live="polite">
            {result.valid ? 'Three offers ready for the board.' : result.reason}
          </p>
          <button
            className="primary"
            disabled={!result.valid}
            onClick={() => setSubmitted(true)}
          >
            Submit to the board <ArrowUpRight size={16} />
          </button>
          <button className="subtle-button board-reset" onClick={() => update([])}>
            Reset squad <RotateCcw size={12} />
          </button>
          {submitted && result.valid && (
            <motion.div
              className="director-result"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              aria-live="polite"
            >
              <span className="eyebrow">THE MODEL’S BOARDROOM VERDICT</span>
              <h3>{result.grade}</h3>
              <p>
                {result.score.toFixed(1)} value-gap score · {money(result.value, 2)} combined
                model estimate.
              </p>
              <div>
                <button onClick={() => share('png')}>
                  <Download size={14} />
                  Result PNG
                </button>
                <button onClick={() => share('link')}>
                  <Share2 size={14} />
                  Copy share link
                </button>
              </div>
              <Hint>Grade bands are a game rule, not a trained success prediction.</Hint>
            </motion.div>
          )}
          {message && (
            <p role="status" className="share-message">
              {message}
            </p>
          )}
        </aside>
      </div>
      <Hint>
        Historical January 2025 pool. Default offers use the last estimated valuation only as a
        starting point; they are not asking prices or evidence of availability. Model and
        age/minutes coverage are unchanged. No wages, role fit, squad balance or contracts.
        Lower offers mechanically improve the grade; acceptance by a selling club is not
        modelled. Grades: Genius ≥25, Smart ≥10, Balanced ≥−10, Risky ≥−30, otherwise Sacked.
      </Hint>
    </section>
  );
}
function Analyst() {
  const [flip, setFlip] = useState(false),
    [signed, setSigned] = useState(false);
  const { reduced } = useMotionPreferences();
  const back = useRef(),
    front = useRef();
  const link = emailDraft(portfolio.email);
  function sign() {
    setSigned(true);
    if (link) window.location.href = link;
  }
  useEffect(() => {
    if (!signed) return;
    const id = setTimeout(() => setSigned(false), 5000);
    return () => clearTimeout(id);
  }, [signed]);
  return (
    <section className="analyst-section">
      <Confetti active={signed} />
      <div className="experience-title">
        <span className="eyebrow">YOUR NEXT DATA SIGNING</span>
        <h2>
          NO TRANSFER FEE.
          <br />
          <span>PLENTY OF POTENTIAL.</span>
        </h2>
        <p>
          Meet the analyst behind the audit. Maths student. Curious about football. Serious
          about showing the working.
        </p>
        <button className="primary sign-piyush" onClick={sign}>
          Sign Piyush <ArrowUpRight size={17} />
        </button>
        {signed && (
          <div role="status" className="sign-announcement">
            <strong>
              HERE WE GO!
              <br />
              Piyush joins your team
            </strong>
            <p>
              {link
                ? 'An addressed email draft has been requested. Nothing has been sent.'
                : 'Email is a placeholder. Add your address in web/src/portfolio.js to activate the draft.'}
            </p>
          </div>
        )}
      </div>
      <div
        className="analyst-card"
        data-flipped={flip}
        data-reduced={reduced}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setFlip(false);
            setTimeout(() => front.current?.focus(), 0);
          }
        }}
      >
        <motion.div
          className="analyst-inner"
          animate={{ rotateY: reduced ? 0 : flip ? 180 : 0 }}
          transition={{
            duration: reduced ? 0 : motionDuration('--motion-duration-card', 0.65),
          }}
        >
          <div
            className="analyst-face analyst-front"
            inert={flip ? true : undefined}
            aria-hidden={flip}
          >
            <div className="analyst-card-top">
              <span>DATA ANALYST</span>
              <span>19 / INDIA</span>
            </div>
            <div className="analyst-portrait" aria-hidden="true">
              <span>P</span>
              <svg viewBox="0 0 300 260">
                <circle cx="150" cy="75" r="35" />
                <path d="M45 245v-35q0-80 105-80t105 80v35" />
              </svg>
              <i>PIYUSH</i>
            </div>
            <h3>PIYUSH</h3>
            <p>BSc MATHEMATICS · ANALYST IN THE MAKING</p>
            <div className="skill-grid">
              {Object.entries(portfolio.skillRatings).map(([k, v]) => (
                <div key={k}>
                  <strong>{v ?? '—'}</strong>
                  <span>{k}</span>
                </div>
              ))}
            </div>
            <small>Skill ratings are placeholders—not invented self-assessments.</small>
            <button
              ref={front}
              onClick={() => {
                setFlip(true);
                setTimeout(() => back.current?.focus(), 0);
              }}
            >
              Flip to the contact sheet ↻
            </button>
          </div>
          <div
            className="analyst-face analyst-back"
            inert={!flip ? true : undefined}
            aria-hidden={!flip}
          >
            <span className="eyebrow">MEET THE ANALYST / CONTACT SHEET</span>
            <h3>
              LET’S BUILD
              <br />
              SOMETHING
              <br />
              <span>WORTH AUDITING.</span>
            </h3>
            <p>
              Evidence in this portfolio: pandas cleaning, DuckDB SQL, time-split valuation
              modelling, React and 3D interface work.
            </p>
            <div className="contact-links">
              {[
                ['LinkedIn', portfolio.linkedin],
                ['GitHub', portfolio.github],
                ['Email', link],
                ['Résumé', portfolio.resume],
              ].map(([label, url]) =>
                url ? (
                  <a
                    key={label}
                    href={url}
                    target={label === 'Email' ? undefined : '_blank'}
                    rel="noreferrer"
                  >
                    {label}
                    <ArrowUpRight size={14} />
                  </a>
                ) : (
                  <button key={label} disabled>
                    {label}
                    <span>ADD {label === 'Email' ? 'ADDRESS' : 'URL'}</span>
                  </button>
                ),
              )}
            </div>
            <button
              ref={back}
              className="analyst-return"
              onClick={() => {
                setFlip(false);
                setTimeout(() => front.current?.focus(), 0);
              }}
            >
              ↶ Back to the player card
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
function Battle() {
  const { data, error } = useResource('/data/twins.json');
  const [left, setLeft] = useState(418560),
    [right, setRight] = useState(148455),
    [searchA, setA] = useState(''),
    [searchB, setB] = useState('');
  const { reduced } = useMotionPreferences();
  if (error || !data) return <Hint>{error || 'Loading the dated player pool…'}</Hint>;
  const pool = data.profiles,
    a = pool.find((p) => p.player_id === left) ?? pool[0],
    b = pool.find((p) => p.player_id === right) ?? pool[1];
  const fields = [
    ['goals_per90', 'Goals'],
    ['assists_per90', 'Assists'],
    ['yellow_cards_per90', 'Yellows'],
    ['red_cards_per90', 'Reds'],
  ];
  const points = (p) =>
    fields
      .map(([f], i) => {
        const r = (95 * p[f]) / Math.max(a[f], b[f], 0.01),
          ang = (i * Math.PI) / 2 - Math.PI / 2;
        return `${150 + Math.cos(ang) * r},${140 + Math.sin(ang) * r}`;
      })
      .join(' ');
  const selectors = [
    [a, setLeft, searchA, setA, 'A'],
    [b, setRight, searchB, setB, 'B'],
  ];
  return (
    <section>
      <div className="experience-title">
        <span className="eyebrow">THE HEAD-TO-HEAD</span>
        <h2>
          LET THE
          <br />
          <span>NUMBERS FACE OFF.</span>
        </h2>
        <p>
          Two dated statistical profiles. No imaginary overall rating. No ‘better player’
          verdict.
        </p>
      </div>
      <div className="battle-controls">
        {selectors.map(([player, set, search, setSearch, label]) => (
          <label key={label}>
            Player {label}
            <input
              aria-label={`Battle player ${label} search`}
              value={search}
              placeholder="Filter names…"
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label={`Battle player ${label}`}
              value={player.player_id}
              onChange={(e) => set(+e.target.value)}
            >
              {[
                player,
                ...pool
                  .filter(
                    (p) =>
                      p.player_id !== player.player_id &&
                      p.player_name.toLowerCase().includes(search.toLowerCase()),
                  )
                  .slice(0, 40),
              ].map((p) => (
                <option key={p.player_id} value={p.player_id}>
                  {p.player_name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="battle-stage">
        {[a, b].map((p, i) => (
          <motion.article
            key={i}
            className={'battle-card battle-card-' + i}
            initial={false}
            animate={{ rotateY: reduced ? 0 : i === 0 ? 12 : -12 }}
          >
            <span className="eyebrow">{i === 0 ? 'REFERENCE' : 'CHALLENGER'} / JAN 2025</span>
            <PlayerPhoto id={p.player_id} name={p.player_name} className="battle-portrait" />
            <h3>{p.player_name}</h3>
            <p>{integer(p.minutes_365d)} observed minutes</p>
            <div>
              {fields.map(([f, label]) => (
                <span key={f}>
                  <b>{p[f].toFixed(3)}</b>
                  {label} /90
                </span>
              ))}
            </div>
          </motion.article>
        ))}
        <div className="battle-center">
          <b>VS</b>
          <svg
            viewBox="0 0 300 290"
            role="img"
            aria-label="Pair-normalized per-90 radar; exact rates in player cards"
          >
            {[0.25, 0.5, 0.75, 1].map((k) => (
              <polygon
                key={k}
                points={`150,${140 - 95 * k} ${150 + 95 * k},140 150,${140 + 95 * k} ${150 - 95 * k},140`}
                fill="none"
                stroke="#c2c9ca"
              />
            ))}
            <motion.polygon
              animate={{ points: points(a) }}
              transition={{
                duration: reduced ? 0 : motionDuration('--motion-duration-card', 0.65),
              }}
              fill="#dd573833"
              stroke="#dd5738"
              strokeWidth="2"
            />
            <motion.polygon
              animate={{ points: points(b) }}
              transition={{
                duration: reduced ? 0 : motionDuration('--motion-duration-card', 0.65),
              }}
              fill="#5a85a422"
              stroke="#5a85a4"
              strokeWidth="2"
            />
            <text x="150" y="24" textAnchor="middle">
              GOALS
            </text>
            <text x="268" y="144">
              ASSISTS
            </text>
            <text x="150" y="270" textAnchor="middle">
              YELLOWS
            </text>
            <text x="7" y="144">
              REDS
            </text>
          </svg>
          <small>
            PAIR-NORMALIZED DISPLAY
            <br />
            NOT A QUALITY SCORE
          </small>
        </div>
      </div>
      <Hint>
        As of 1 January 2025; preceding 365 days, 900-minute minimum. No position,
        league-strength or passing/defensive data. A larger disciplinary axis is not a positive
        attribute. Same player may be selected to check an identical profile.
      </Hint>
    </section>
  );
}
function TimeMachine({ data }) {
  const [season, setSeason] = useState(2012);
  const { reduced, compact } = useMotionPreferences();
  const [ref, visible] = useVisible();
  useSharedInterval(
    () => setSeason((s) => (s >= 2025 ? 2012 : s + 1)),
    1400,
    !reduced && !compact && visible,
  );
  const rows = seasonRace(data.clubSeasons, season);
  return (
    <section ref={ref}>
      <div className="experience-title">
        <span className="eyebrow">REWIND THE TRANSFER MARKET</span>
        <h2>
          DIFFERENT SEASON.
          <br />
          <span>DIFFERENT ARMS RACE.</span>
        </h2>
        <p>
          Recorded incoming fees; nominal, not inflation-adjusted, and not total deal costs.
        </p>
      </div>
      <div className="race-controls">
        <strong>{seasonLabel(season)}</strong>
        <input
          aria-label="Time machine season"
          type="range"
          min="2012"
          max="2025"
          value={season}
          onChange={(e) => setSeason(+e.target.value)}
        />
      </div>
      <div className="race-board">
        {rows.slice(0, 10).map((r, i) => (
          <motion.div
            layout={!reduced ? 'position' : false}
            key={r.club_id}
            className="race-row"
            transition={{
              duration: reduced ? 0 : motionDuration('--motion-duration-layout', 0.7),
            }}
          >
            <span>{String(i + 1).padStart(2, '0')}</span>
            <b className="race-club-label">
              <ClubBadge clubId={r.club_id} name={r.club_name} size={24} nameAdjacent />
              <span>{shortClub(r.club_name)}</span>
            </b>
            <div>
              <motion.i
                initial={false}
                animate={{
                  width: `${(100 * (r.known_recorded_spend_eur ?? 0)) / (rows[0].known_recorded_spend_eur || 1)}%`,
                }}
                transition={{
                  duration: reduced ? 0 : motionDuration('--motion-duration-scene', 0.8),
                }}
              />
            </div>
            <strong>{money(r.known_recorded_spend_eur, 2)}</strong>
            <small>{r.unknown_fee_records} fees unknown</small>
          </motion.div>
        ))}
      </div>
      <Hint>
        Rankings use each season’s PL club set and known fees. Club values can be missing;
        unknown fees are not imputed. The race auto-cycles only while visible and pauses in a
        hidden document; Motion Off, reduced motion or a constrained device leaves the season
        slider in manual control.
      </Hint>
    </section>
  );
}
function Galaxy() {
  const { data, error } = useResource('/data/wow.json');
  const [selected, setSelected] = useState(null),
    [enabled, setEnabled] = useState(false),
    [failed, setFailed] = useState(false);
  const [ref, visible] = useVisible();
  const { reduced, compact } = useMotionPreferences();
  const lost = useCallback(() => {
    setFailed(true);
    setEnabled(false);
  }, []);
  if (error || !data) return <Hint>{error || 'Mapping the recorded movements…'}</Hint>;
  const current = selected ?? data.nodes[0].id,
    names = new Map(data.nodes.map((n) => [n.id, n.name])),
    routes = data.flows.filter((f) => f.from === current || f.to === current);
  const xy = (id) => {
    const i = data.nodes.findIndex((n) => n.id === id);
    return id === 0
      ? [300, 210]
      : [
          300 + Math.cos((i * 2 * Math.PI) / 10) * 235,
          210 + Math.sin((i * 2 * Math.PI) / 10) * 160,
        ];
  };
  return (
    <section ref={ref}>
      <div className="experience-title">
        <span className="eyebrow">THE TRANSFER GALAXY</span>
        <h2>
          CLUBS AS PLANETS.
          <br />
          <span>DEALS IN ORBIT.</span>
        </h2>
        <p>
          Every route below comes from recorded 2025 incoming Premier League movements. The
          universe is a visual metaphor, not a physical model.
        </p>
      </div>
      <div className="galaxy-toolbar">
        <label className="wow-select">
          Inspect a planet
          <select
            aria-label="Galaxy club"
            value={current}
            onChange={(e) => setSelected(+e.target.value)}
          >
            {data.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          {!reduced && !compact && !failed && (
            <button
              className="primary"
              onClick={() => {
                if (!enabled && !supportsWebGL2()) {
                  lost();
                  return;
                }
                setEnabled(!enabled);
              }}
            >
              {enabled ? '3D off' : 'Enter 3D galaxy'}
            </button>
          )}
        </div>
      </div>
      <div
        className="galaxy-viewport"
        data-galaxy={enabled && !failed && !reduced ? '3d' : '2d'}
      >
        {enabled && !failed && !reduced ? (
          <Boundary onLost={lost}>
            <Suspense fallback={<p className="galaxy-loading">Building the galaxy…</p>}>
              <GalaxyScene
                data={data}
                selected={current}
                onSelect={setSelected}
                active={visible}
                paused={false}
                onLost={lost}
              />
            </Suspense>
          </Boundary>
        ) : (
          <svg
            viewBox="0 0 600 420"
            aria-label="Recorded transfer routes. Use the club selector or planet buttons."
          >
            {data.flows
              .filter((f) => f.from !== f.to)
              .map((f, i) => {
                const a = xy(f.from),
                  b = xy(f.to);
                return (
                  <path
                    key={i}
                    d={`M${a} Q300,100 ${b}`}
                    stroke={f.to === current || f.from === current ? '#dd5738' : '#bac8cc'}
                    strokeWidth={f.to === current ? 1.5 : 0.6}
                    fill="none"
                  />
                );
              })}
            {data.nodes.map((n, i) => {
              const [x, y] = xy(n.id);
              return (
                <g
                  key={n.id}
                  role="button"
                  aria-label={`Inspect ${n.name}`}
                  tabIndex="0"
                  onClick={() => setSelected(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(n.id);
                    }
                  }}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={n.id === 0 ? 15 : 12 + Math.sqrt(n.known_fees_eur / 1e8) * 3}
                    fill={n.id === current ? '#dd5738' : '#6c8a9a'}
                    stroke="#d99d84"
                  />
                  <text className="galaxy-club-label" x={x} y={y + 33} textAnchor="middle">
                    <title>{n.name}</title>
                    {shortClub(n.name)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      {failed && <Hint>WebGL unavailable. The route map and exact table remain usable.</Hint>}
      <div className="galaxy-ledger">
        <h3>{names.get(current)} / ROUTE LEDGER</h3>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Movements</th>
                <th>Known fees</th>
                <th>Unknown fees</th>
              </tr>
            </thead>
            <tbody>
              {routes.map((r, i) => (
                <tr key={i}>
                  <td>{names.get(r.from)}</td>
                  <td>{names.get(r.to)}</td>
                  <td>{r.movements}</td>
                  <td>{money(r.known_fees_eur, 2)}</td>
                  <td>{r.unknown_fees}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Hint>
        {data.movements} source movements · {money(data.known_fees_eur, 2)} recorded fees. Top
        ten destination clubs are individual planets; every other club is grouped into “Other
        clubs.” Hub self-flows are listed, not drawn. Comets follow route direction; speed is
        decorative, not transfer frequency. Mobile/reduced-motion use the 2D map.
      </Hint>
    </section>
  );
}
function Story({ data }) {
  const ref = useRef(),
    { reduced, compact } = useMotionPreferences();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const [activeChapter, setActiveChapter] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    const next = Math.min(2, Math.floor(value * 3));
    setActiveChapter((current) => (current === next ? current : next));
  });
  const rotate = useTransform(scrollYProgress, [0, 1], [6, -2]),
    zoom = useTransform(scrollYProgress, [0, 1], [0.99, 1.02]);
  const leader = aggregateClubs(data.clubSeasons)[0];
  const facts = [
    [
      '01',
      'THE PRICE OF AMBITION.',
      money(leader.spend, 2),
      `${shortClub(leader.club_name)} leads known incoming fees across the full audit. This is the largest recorded fee total, not a measure of sporting value or a club’s return.`,
    ],
    [
      '02',
      'MONEY ISN’T THE WHOLE MATCH.',
      data.meta.pooled_correlation.toFixed(3),
      'The pooled spending–points correlation is positive. It is an association, not proof that transfer fees cause better results.',
    ],
    [
      '03',
      'A MODEL. NOT A CRYSTAL BALL.',
      money(data.meta.model_mae_eur, 0),
      `Gradient boosting’s average absolute error on 2025 valuations. Above €10M, error is ${money(data.meta.high_value_mae_eur, 2)}. Context and uncertainty belong in the story.`,
    ],
  ];
  return (
    <section className="scroll-story" ref={ref}>
      <div className="story-sticky" aria-hidden="true">
        <motion.div
          className="story-pitch"
          style={reduced || compact ? {} : { rotateX: rotate, scale: zoom }}
        >
          <i />
          <b>
            FOLLOW
            <br />
            THE MONEY.
          </b>
          <span>PIYUSH / FOOTBALL TRANSFER AUDIT</span>
        </motion.div>
      </div>
      <div className="story-chapters">
        {facts.map(([n, title, stat, body], index) => (
          <article
            className="story-chapter"
            key={n}
            data-scroll-active={activeChapter === index ? 'true' : 'false'}
          >
            <span className="eyebrow">THE AUDIT / CHAPTER {n}</span>
            <h2>{title}</h2>
            <strong>{stat}</strong>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
function MoneyRain({ data }) {
  const [rain, setRain] = useState(false),
    [run, setRun] = useState(0);
  const { reduced, compact } = useMotionPreferences();
  const total = aboveModelTotal(data.transfers),
    rows = data.transfers
      .filter((r) => r.score_status === 'eligible_value_gap')
      .sort(
        (a, b) =>
          b.transfer_fee - b.predicted_value_eur - (a.transfer_fee - a.predicted_value_eur),
      )
      .slice(0, 5);
  useEffect(() => {
    if (!rain) return;
    const t = setTimeout(() => setRain(false), 3200);
    return () => clearTimeout(t);
  }, [rain, run]);
  return (
    <section className="money-room">
      <div className="experience-title">
        <span className="eyebrow">MONEY UNDER REVIEW</span>
        <h2>
          BIG FEES.
          <br />
          <span>ABOVE-MODEL GAPS.</span>
        </h2>
        <p>
          This counter totals positive fee-over-model gaps across scored 2025 movements. It
          does not measure transfer success, failure or total deal costs.
        </p>
      </div>
      <div className="money-counter">
        <small>AGGREGATE ABOVE-MODEL FEE GAP</small>
        <strong>{money(total, 2)}</strong>
        <button
          className="primary"
          onClick={() => {
            setRun(run + 1);
            setRain(true);
          }}
        >
          Make the money rain <span>€ ↓</span>
        </button>
        {rain && !reduced && (
          <div className="money-rain" key={run} aria-hidden="true">
            {Array.from({ length: compact ? 8 : 26 }, (_, i) => (
              <motion.i
                key={i}
                initial={{ y: -80, x: 0, rotate: i * 23 }}
                animate={{ y: 680, x: Math.sin(i) * 80, rotate: i * 67 }}
                transition={{ duration: 2 + (i % 5) * 0.15, delay: (i % 7) * 0.08 }}
                style={{ left: `${(i * 37) % 95}%` }}
              >
                €
              </motion.i>
            ))}
          </div>
        )}
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Player</th>
              <th>Recorded fee</th>
              <th>Model estimate</th>
              <th>Above-model gap</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.record_id}>
                <td>{r.player_name}</td>
                <td>{money(r.transfer_fee, 2)}</td>
                <td>{money(r.predicted_value_eur, 2)}</td>
                <td>{money(r.transfer_fee - r.predicted_value_eur, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Hint>
        No sporting outcomes, wages, add-ons, contracts or sale proceeds are included. Large
        gaps are not literal losses or allegations of fraud. The model was evaluated on
        valuations, not transfer-day outcomes. Reduced-motion keeps the numerical view without
        the rain.
      </Hint>
    </section>
  );
}
export function Cinema({ onClose }) {
  const { reduced, compact } = useMotionPreferences();
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [phase, setPhase] = useState(0),
    [supported] = useState(() => !reduced && !compact && supportsWebGL2());
  const close = useRef();
  const start = useCallback(() => setReady(true), []),
    lost = useCallback(() => setFailed(true), []);
  useEffect(() => {
    close.current?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handle = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        e.preventDefault();
        close.current?.focus();
      }
    };
    document.addEventListener('keydown', handle);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener('keydown', handle);
    };
  }, [onClose]);
  useEffect(() => {
    if (!ready || reduced) return;
    const ids = [
      setTimeout(() => setPhase(1), 1200),
      setTimeout(() => setPhase(2), 3100),
      setTimeout(onClose, 5300),
    ];
    return () => ids.forEach(clearTimeout);
  }, [ready, reduced, onClose]);
  useEffect(() => {
    if (!supported || failed) setReady(true);
  }, [supported, failed]);
  return (
    <div
      className="cinema"
      role="dialog"
      aria-modal="true"
      aria-label="Matchday cinematic intro"
    >
      <button ref={close} onClick={onClose} className="cinema-skip">
        {reduced ? 'Enter the audit' : 'Skip intro'} <X size={15} />
      </button>
      {supported && !failed ? (
        <Boundary onLost={lost}>
          <Suspense fallback={<p className="cinema-loading">Switching on the floodlights…</p>}>
            <CinemaScene onReady={start} onLost={lost} />
          </Suspense>
        </Boundary>
      ) : (
        <div className="cinema-lite" aria-hidden="true">
          <div className="cinema-lite-pitch" />
          <span>◉</span>
        </div>
      )}
      <div className="cinema-copy" aria-live="polite">
        <span>TRANSFER AUDIT / MATCHDAY</span>
        <motion.h2
          key={phase}
          initial={reduced ? false : { opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {reduced
            ? 'FOLLOW THE MONEY.'
            : phase === 0
              ? 'LIGHTS ON.'
              : phase === 1
                ? 'FOLLOW THE MONEY.'
                : 'HERE’S THE EVIDENCE.'}
        </motion.h2>
        <p>
          {!supported
            ? 'Lighter cinematic · no WebGL required'
            : 'A five-second flight onto the pitch. Always skippable.'}
        </p>
      </div>
    </div>
  );
}
export default function Matchday({ data }) {
  const { reduced } = useMotionPreferences();
  const [view, setView] = useState('director');
  return (
    <div className="matchday">
      <div className="matchday-banner">
        <div>
          <span className="eyebrow">
            <i />
            MATCHDAY / THE INTERACTIVE EDITION
          </span>
          <h1>
            DON’T JUST WATCH.
            <br />
            <span>MAKE THE CALL.</span>
          </h1>
        </div>
        <div className="matchday-seal" aria-hidden="true">
          <span>THE</span>
          <b>12TH</b>
          <span>PLAYER IS YOU</span>
        </div>
      </div>
      <nav className="experience-nav" aria-label="Matchday experiences">
        {choices.map(([id, n, label]) => (
          <button
            key={id}
            className={view === id ? 'active' : ''}
            aria-current={view === id ? 'page' : undefined}
            onClick={() => setView(id)}
          >
            <span>{n}</span>
            {label}
          </button>
        ))}
      </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduced ? 0 : motionDuration('--motion-duration-fast', 0.15),
          }}
        >
          {view === 'director' ? (
            <Director data={data} />
          ) : view === 'analyst' ? (
            <Analyst />
          ) : view === 'battle' ? (
            <Battle />
          ) : view === 'time' ? (
            <TimeMachine data={data} />
          ) : view === 'galaxy' ? (
            <Galaxy />
          ) : view === 'story' ? (
            <Story data={data} />
          ) : (
            <MoneyRain data={data} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
