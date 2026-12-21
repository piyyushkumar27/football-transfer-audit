import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Reveal,
  AnimatedNumber,
  PlayerFlipCard,
  useMotionPreferences,
  motionDuration,
  motionEasing,
  motionLength,
  EffectsModeProvider,
} from './Motion';
import HeroVisual from './HeroVisual';
import { PortraitProvider, PlayerPhoto, PhotoDeck } from './PlayerPhotos';
import ClubBadge from './ClubBadge';
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDownRight,
  Activity,
  Search,
  ChevronDown,
  ShieldCheck,
  ScanLine,
  Users,
  SlidersHorizontal,
  Info,
  Download,
  Menu,
  X,
  ExternalLink,
  Check,
  Target,
} from 'lucide-react';
import {
  money,
  integer,
  seasonLabel,
  shortClub,
  aggregateClubs,
  findTwins,
  januaryCandidates,
  watchlistCSV,
} from './analytics';
import './vibrant-tokens.css';
import './motion-tokens.css';
import './style.css';
import './wow.css';
import './editorial.css';
import './street.css';
import './vibrant-findings.css';
import './vibrant-methodology.css';
import './vibrant-app.css';
import './clean-theme.css';
import './animation-v2.css';
import StreetEnergy from './StreetEnergy';
import { assetUrl } from './asset-url';
const Matchday = lazy(() => import('./Wow'));
const Cinema = lazy(() => import('./Wow').then((m) => ({ default: m.Cinema })));
const SpendChart = lazy(() => import('./Charts').then((m) => ({ default: m.SpendChart })));
const TrendChart = lazy(() => import('./Charts').then((m) => ({ default: m.TrendChart })));
const TwinRadar = lazy(() => import('./Charts').then((m) => ({ default: m.TwinRadar })));
const AuditMotion = lazy(() => import('./AuditMotion'));
const LeagueExplorer = lazy(() => import('./LeagueExplorer'));
const PlayerProfile = lazy(() => import('./PlayerProfile'));
const tabs = [
  ['overview', 'The audit'],
  ['leagues', 'Leagues'],
  ['deals', 'Value gaps'],
  ['twins', 'Twin finder'],
  ['january', 'January lab'],
  ['matchday', 'Matchday'],
  ['methodology', 'Method'],
];
const analysisQuestions = [
  [
    'What is the audit trying to answer?',
    'It asks where the recorded Premier League transfer fees went and what the available evidence says about results and player valuations. It describes the records; it cannot isolate the effect of a signing or define a club’s full return.',
  ],
  [
    'Which competitions and seasons are covered?',
    'The transfer audit spans Premier League seasons 2012/13–2025/26. The Leagues explorer covers both the Premier League and La Liga across those same 14 seasons.',
  ],
  [
    'What does a club’s recorded spend mean?',
    'It is the sum of known nominal incoming fees in the available transfer records. It is not net spend or total squad cost; wages, add-ons and other deal terms are not captured completely.',
  ],
  [
    'Why are zero and unknown fees treated differently?',
    'Zero is a numeric amount recorded as zero. Unknown means no usable fee is present. Unknown is never changed to zero, and zero does not by itself tell us what kind of movement occurred.',
  ],
  [
    'Can the data distinguish loans from permanent or free transfers?',
    'Not reliably. The source lacks a dependable transfer-type field, so zero-fee movements remain unclassified and candidate movements are not all guaranteed to be permanent signings.',
  ],
  [
    'What does the highest recorded fee total show?',
    'It shows known incoming fees only. It does not include full deal economics, player roles, injuries or counterfactuals, and it does not establish sporting value or causation.',
  ],
  [
    'How are club points calculated?',
    'League match outcomes are counted as three points for a win, one for a draw and zero for a loss. The totals are based on match results and do not apply official points deductions.',
  ],
  [
    'What does the player-value model estimate?',
    'It estimates Transfermarkt’s market-value figure at a valuation date. That is not a transfer fee, asking price, realized sale price or independent ground truth of a player’s ability.',
  ],
  [
    'What information goes into the model?',
    'It uses the last strictly earlier estimated value, time since that valuation, age and earlier appearance-based minutes, goals, assists and cards. Transfer fees and future information are not model inputs.',
  ],
  [
    'How was the model tested?',
    'The chronological split trains on 2013–2023, selects the model using 2024 and holds 2025 out for testing. The reported average error is not an individual confidence interval or a guarantee.',
  ],
  [
    'What does a “value gap” mean?',
    'For eligible records it compares a recorded fee with the model’s estimated market value. A positive gap means the estimate is above the fee; it is a descriptive comparison, not evidence of transfer success, failure, causation or misconduct.',
  ],
  [
    'Why are some transfers not scored?',
    'A score is shown only when the record meets the model and fee eligibility rules. Missing or unsuitable inputs remain unscored rather than being guessed or filled with zero.',
  ],
  [
    'Why might a player be missing from a season roster?',
    'The Leagues explorer lists players with at least one recorded league appearance, not official registered squads. An absent name is not proof that the player was not registered or involved.',
  ],
];
function Select({ label, value, onChange, children }) {
  return (
    <label className="select-wrap">
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}
function ClubPicker({ label, value, onChange, options, allLabel = 'All clubs' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const selected = options.find((option) => String(option.club_id) === String(value));
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);
  function choose(nextValue) {
    onChange(String(nextValue));
    setOpen(false);
    triggerRef.current?.focus();
  }
  function handleOptionKeyDown(event, index) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      optionRefs.current[Math.min(index + 1, options.length)].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      optionRefs.current[Math.max(index - 1, 0)].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionRefs.current[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      optionRefs.current[options.length].focus();
    }
  }
  return (
    <div className="club-picker" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="club-picker-trigger"
        aria-label={`${label}: ${selected?.club_name ?? allLabel}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (open) {
              optionRefs.current[0]?.focus();
            } else {
              setOpen(true);
              requestAnimationFrame(() => optionRefs.current[0]?.focus());
            }
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
              setOpen(true);
              requestAnimationFrame(() => optionRefs.current[options.length]?.focus());
            } else {
              optionRefs.current[options.length]?.focus();
            }
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      >
        {selected && (
          <ClubBadge
            clubId={selected.club_id}
            name={selected.club_name}
            size={24}
            nameAdjacent
          />
        )}
        <span className="club-picker-label">{selected?.club_name ?? allLabel}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="club-picker-list" role="listbox" aria-label={label}>
          <button
            ref={(node) => (optionRefs.current[0] = node)}
            type="button"
            role="option"
            aria-selected={value === 'all'}
            onClick={() => choose('all')}
            onKeyDown={(event) => handleOptionKeyDown(event, 0)}
          >
            {allLabel}
          </button>
          {options.map((option, index) => (
            <button
              key={option.club_id}
              ref={(node) => (optionRefs.current[index + 1] = node)}
              type="button"
              role="option"
              aria-selected={String(value) === String(option.club_id)}
              onClick={() => choose(option.club_id)}
              onKeyDown={(event) => handleOptionKeyDown(event, index + 1)}
            >
              <ClubBadge
                clubId={option.club_id}
                name={option.club_name}
                size={24}
                nameAdjacent
              />
              <span>{option.club_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Tag({ children, green = false }) {
  return <span className={'tag ' + (green ? 'green' : '')}>{children}</span>;
}
function Note({ children }) {
  return (
    <div className="note">
      <Info size={15} />
      <span>{children}</span>
    </div>
  );
}
function SearchBox({
  value,
  onChange,
  placeholder = 'Find a player…',
  label = 'Search players',
}) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
function StaticPitch({ scene, ready = false }) {
  return (
    <div className="pitch-art" data-ready={ready}>
      <div className="pitch-top">
        <span>RECRUITMENT INTELLIGENCE</span>
        <ScanLine size={18} />
      </div>
      <svg viewBox="0 0 500 330" aria-hidden="true">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#293522" strokeWidth=".5" />
          </pattern>
          <radialGradient id="glow">
            <stop stopColor="#dd5738" stopOpacity=".24" />
            <stop offset="1" stopColor="#dd5738" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="500" height="330" fill="url(#grid)" />
        <ellipse cx="250" cy="174" rx="180" ry="145" fill="url(#glow)" />
        <g fill="none" stroke="#607449" strokeWidth="1">
          <path d="M50 68 382 42 461 257 80 303Z" />
          <path d="m214 55 39 226" />
          <ellipse cx="235" cy="168" rx="52" ry="61" transform="rotate(-12 235 168)" />
          <path d="m58 121 68-6 18 120-71 10m335-136-66 8 37 114 67-10" />
        </g>
        <g fill="#dd5738">
          <circle cx="154" cy="111" r="4" />
          <circle cx="318" cy="204" r="4" />
          <circle cx="352" cy="95" r="4" />
          <circle cx="187" cy="237" r="4" />
        </g>
        <g stroke="#dd5738" strokeDasharray="4 5" opacity=".6">
          <path d="m154 111 164 93M318 204l34-109M187 237l165-142" />
        </g>
        <g transform="translate(235 163) rotate(-12)">
          <circle r="43" fill="#c8d4bd" />
          <path d="m0-21 20 15-8 24h-25l-8-24Z" fill="#172012" />
          <path
            d="m-21-6-19-8m60 8 20-8M0-21v-21m12 60 14 16m-39-16-14 16"
            stroke="#172012"
            strokeWidth="3"
          />
          <circle r="55" fill="none" stroke="#dd5738" strokeDasharray="2 7" />
        </g>
      </svg>
      {scene}
      <div className="pitch-bottom">
        <span>
          <i /> SIGNAL, NOT SPECULATION.
        </span>
        <span>01 / 04</span>
      </div>
      <div className="float-label">
        <Activity size={15} />
        <div>
          <b>Every fee. Under scrutiny.</b>
          <small>Source-backed. Independently analysed.</small>
        </div>
      </div>
    </div>
  );
}
function SectionHead({ eyebrow, title, children }) {
  return (
    <div className="section-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
function EffectsControl() {
  const { effectsMode, setEffectsMode, systemReduced, deviceProfile } = useMotionPreferences();
  const modes = ['full', 'reduced', 'off'];
  const defaultLabel = systemReduced
    ? 'Off by system reduced-motion preference'
    : deviceProfile.lowPower
      ? 'Reduced for this device profile'
      : 'Full on this capable desktop';
  return (
    <div
      className="effects-control"
      role="group"
      aria-label="Effects mode"
      title={defaultLabel}
    >
      <span className="effects-control-label">Effects:</span>
      {modes.map((mode) => (
        <button
          key={mode}
          type="button"
          aria-label={`Effects: ${mode[0].toUpperCase()}${mode.slice(1)}`}
          aria-pressed={effectsMode === mode}
          onClick={() => setEffectsMode(mode)}
        >
          {mode[0].toUpperCase() + mode.slice(1)}
        </button>
      ))}
    </div>
  );
}
function App() {
  const { reduced, compact } = useMotionPreferences();
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [tab, setTab] = useState(() => {
      const params = new URLSearchParams(location.search);
      return params.get('view') === 'method'
        ? 'methodology'
        : params.has('director')
          ? 'matchday'
          : 'overview';
    }),
    [mobile, setMobile] = useState(false),
    [method, setMethod] = useState(false),
    [saved, setSaved] = useState([]),
    [cinema, setCinema] = useState(false),
    [profileId, setProfileId] = useState(null),
    [profileTwin, setProfileTwin] = useState(null);
  const cinemaTrigger = useRef(null);
  const profileReturnFocus = useRef(null);
  const openPlayerProfile = useCallback((playerId, supplementalTwin = null) => {
    if (playerId == null) return;
    profileReturnFocus.current = document.activeElement;
    setProfileId(playerId);
    setProfileTwin(supplementalTwin);
  }, []);
  const closeCinema = useCallback(() => {
    setCinema(false);
    setTimeout(() => cinemaTrigger.current?.focus({ preventScroll: true }), 0);
  }, []);
  useEffect(() => {
    fetch(assetUrl('/data/audit.json'))
      .then((r) => {
        if (!r.ok) throw new Error('Could not load the audit dataset.');
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  function changeTab(t) {
    setTab(t);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openMethod() {
    setMethod(true);
    window.setTimeout(
      () =>
        document
          .querySelector('.method')
          ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }),
      0,
    );
  }
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <div className="header-inner">
          <button
            className="brand"
            onClick={() => changeTab('overview')}
            aria-label="Transfer Audit home"
          >
            <span className="brand-mark">
              T<span>↗</span>A
            </span>
            <span>
              TRANSFER
              <br />
              <strong>
                AUDIT<span className="lime">.</span>
              </strong>
            </span>
          </button>
          <nav aria-label="Main navigation" className={mobile ? 'open' : ''}>
            {tabs.map(([id, label]) => (
              <button
                key={id}
                onClick={() => changeTab(id)}
                className={tab === id ? 'active' : ''}
                aria-current={tab === id ? 'page' : undefined}
              >
                {label}
                {tab === id && <span />}
              </button>
            ))}
          </nav>
          <button className="about-button" onClick={openMethod}>
            <span className="status-dot" />
            Built by Piyush
            <ArrowUpRight size={15} />
          </button>
          <button
            className="mobile-menu"
            aria-label="Toggle navigation"
            aria-expanded={mobile}
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {cinema && (
        <Suspense
          fallback={
            <div className="cinema" role="dialog" aria-label="Loading intro">
              <button className="cinema-skip" onClick={closeCinema}>
                Skip intro
              </button>
            </div>
          }
        >
          <Cinema onClose={closeCinema} />
        </Suspense>
      )}
      <StreetEnergy />
      <main id="main">
        {error ? (
          <div className="empty">
            <h1>Dataset unavailable</h1>
            <p>{error}</p>
            <button onClick={() => window.location.reload()}>Retry</button>
          </div>
        ) : !data ? (
          <div className="loading" role="status" aria-label="Opening the books">
            <span className="loading-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <p>Opening the books…</p>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              className="tab-view"
              initial={
                reduced || compact
                  ? false
                  : { opacity: 0, x: motionLength('--motion-distance-page', 20) }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                reduced || compact
                  ? { opacity: 0 }
                  : { opacity: 0, x: -motionLength('--motion-distance-page', 20) }
              }
              transition={{
                duration:
                  reduced || compact ? 0 : motionDuration('--motion-duration-page', 0.35),
                ease: motionEasing('--motion-ease-in-out', 'cubic-bezier(0.42, 0, 0.58, 1)'),
              }}
            >
              {tab === 'leagues' ? (
                <Suspense fallback={<ChartLoading />}>
                  <LeagueExplorer />
                </Suspense>
              ) : tab === 'methodology' ? (
                <Methodology data={data} />
              ) : tab === 'overview' ? (
                <Overview
                  data={data}
                  onTab={changeTab}
                  onMethod={() => changeTab('methodology')}
                  onCinema={() => setCinema(true)}
                  cinemaTrigger={cinemaTrigger}
                  cinemaOpen={cinema}
                />
              ) : tab === 'deals' ? (
                <Deals data={data} onOpenProfile={openPlayerProfile} />
              ) : tab === 'twins' ? (
                <Twins onOpenProfile={openPlayerProfile} />
              ) : tab === 'matchday' ? (
                <Suspense fallback={<ChartLoading />}>
                  <Matchday data={data} />
                </Suspense>
              ) : (
                <January
                  data={data}
                  saved={saved}
                  setSaved={setSaved}
                  onOpenProfile={openPlayerProfile}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
        {method && (
          <section className="method" aria-label="About this audit">
            <button
              className="close"
              onClick={() => setMethod(false)}
              aria-label="Close methodology"
            >
              <X />
            </button>
            <span className="eyebrow">MEET THE ANALYST</span>
            <h2>
              Football questions.
              <br />
              Mathematical thinking.
            </h2>
            <p>
              I'm Piyush, a BSc Mathematics student building an evidence-first data analyst
              portfolio. This project follows recorded transfer fees and makes the limitations
              visible.
            </p>
            <div className="author-contact" aria-label="Contact Piyush">
              <span className="eyebrow">CONTACT THE ANALYST</span>
              <div className="author-links" aria-label="Piyush's contact links">
                <a
                  href="https://www.linkedin.com/in/piyush-kumar-48ba6344a/"
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn <ExternalLink size={14} />
                </a>
                <a href="https://github.com/piyyushkumar27" target="_blank" rel="noreferrer">
                  GitHub <ExternalLink size={14} />
                </a>
                <a href="mailto:piyushkumarrr27@gmail.com">Email Piyush</a>
              </div>
            </div>
            <div className="method-grid">
              <Reveal>
                <b>01 / SOURCE</b>
                <p>
                  Kaggle davidcariboo/player-scores. Transfermarkt snapshot v
                  {data?.meta.version}, updated {data?.meta.source_updated}.
                </p>
              </Reveal>
              <Reveal>
                <b>02 / METHOD</b>
                <p>
                  Pandas quality checks → DuckDB SQL → chronological valuation ML. Train
                  2013–2023, select on 2024, evaluate on 2025.
                </p>
              </Reveal>
              <Reveal>
                <b>03 / BOUNDARIES</b>
                <p>
                  Known nominal fees only. No wages or add-ons. Loans are unclassified. Points
                  exclude deductions. Model gaps are descriptive comparisons, not evidence of
                  transfer success, failure or misconduct.
                </p>
              </Reveal>
            </div>
            <section className="analysis-faq" aria-labelledby="analysis-faq-title">
              <div className="analysis-faq-heading">
                <span className="eyebrow">THE ANALYSIS / QUESTIONS & ANSWERS</span>
                <h3 id="analysis-faq-title">What the numbers can—and can’t—say.</h3>
                <p>Short answers to the questions behind the audit.</p>
              </div>
              <div className="analysis-faq-list">
                {analysisQuestions.map(([question, answer]) => (
                  <details key={question}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </section>
            <a
              className="text-link"
              href="https://www.kaggle.com/datasets/davidcariboo/player-scores"
              target="_blank"
              rel="noreferrer"
            >
              Explore the source dataset <ExternalLink size={14} />
            </a>
          </section>
        )}
      </main>
      <footer>
        <span className="footer-brand">
          TRANSFER AUDIT<span className="lime">.</span>
        </span>
        <p>A data story by Piyush. Not a verdict on a player.</p>
        <button onClick={() => changeTab('methodology')}>
          Sources & methodology <ArrowUpRight size={13} />
        </button>
        <EffectsControl />
        <p className="photo-credit">
          Player portraits are illustrative source images, not historical match evidence.{' '}
          <a href={assetUrl('/data/media-catalog.json')} target="_blank" rel="noreferrer">
            Photo credits &amp; licences ↗
          </a>
        </p>
      </footer>
      {profileId != null && data && (
        <Suspense
          fallback={
            <div className="player-profile-loading" role="status">
              Opening data profile…
            </div>
          }
        >
          <PlayerProfile
            playerId={profileId}
            data={data}
            supplementalTwin={profileTwin}
            onClose={() => {
              setProfileId(null);
              setProfileTwin(null);
            }}
            returnFocusRef={profileReturnFocus}
          />
        </Suspense>
      )}
    </>
  );
}
function Methodology({ data }) {
  return (
    <article className="methodology-page" aria-labelledby="methodology-title">
      <div className="methodology-hero">
        <span className="eyebrow">THE RECEIPTS / METHOD & LIMITATIONS</span>
        <h1 id="methodology-title">HOW THIS AUDIT WORKS.</h1>
        <p>
          Trace the source, follow the joins, inspect the model, and see what the available
          data cannot establish. This is a transparent audit—not a definitive verdict on clubs,
          players, or transfers.
        </p>
        <nav className="methodology-jumps" aria-label="Methodology sections">
          <a href="#method-data">Data & joins</a>
          <a href="#method-model">Value model</a>
          <a href="#limitations">Known limitations</a>
        </nav>
      </div>
      <section className="methodology-section" id="method-data">
        <span className="methodology-step">01 / SOURCE AND JOINS</span>
        <h2>One source snapshot. Several careful joins.</h2>
        <p>
          The audit uses the Kaggle <em>davidcariboo/player-scores</em> dataset, which
          attributes the underlying transfer, player, club, match and valuation records to
          Transfermarkt. The loaded snapshot is version {data.meta.version}, updated{' '}
          {data.meta.source_updated}. The dataset’s Kaggle license label does not license
          third-party photographs; see the separate portrait-rights note.
        </p>
        <ol className="method-steps">
          <li>
            Transfer rows are linked to player records by player ID. Club IDs are used when
            available, but the source club dimension is not a complete global club directory;
            unmatched references are not silently fabricated or dropped from the source audit.
          </li>
          <li>
            Premier League candidate movements are identified using the destination club’s
            observed participation in the source-labelled season. This creates candidates; it
            does not verify that a record is a permanent signing or that the source transfer
            type is complete.
          </li>
          <li>
            Match results are converted to on-pitch points (3/1/0) for home and away clubs.
            Appearance records connect players, games and their club/season context for
            observed playing-time features. Missing joins remain a coverage limitation.
          </li>
          <li>
            Valuation history and player appearances are ordered by date to construct strictly
            earlier model inputs. Transfer fees are not used as model features or as the
            model’s prediction target.
          </li>
        </ol>
        <p className="methodology-source">
          <a
            href="https://www.kaggle.com/datasets/davidcariboo/player-scores"
            target="_blank"
            rel="noreferrer"
          >
            Open the Kaggle source dataset <ExternalLink size={14} />
          </a>
          <span>Audit cutoff and row-level checks: reports/phase1_audit.md</span>
        </p>
      </section>
      <section className="methodology-section" id="method-fees">
        <span className="methodology-step">02 / RECORDED FEES</span>
        <h2>Zero is a value. Unknown is missing.</h2>
        <div className="methodology-callouts">
          <div>
            <b>Numeric zero</b>
            <p>
              The source records a fee of zero. It may represent a free transfer, loan, loan
              return or another zero-fee movement; the source has no transfer-type field to
              distinguish these.
            </p>
          </div>
          <div>
            <b>Unknown fee</b>
            <p>
              No usable numeric fee is recorded. It remains missing and is never replaced with
              zero.
            </p>
          </div>
          <div>
            <b>Positive fee</b>
            <p>
              A positive fee is a recorded amount, not necessarily the full guaranteed cost.
              The data does not establish all add-ons or later clauses.
            </p>
          </div>
        </div>
        <p>
          Club totals sum observed incoming fees in nominal euros. They are not net spend,
          squad cost, or a causal measure of points. On-pitch points are not adjusted for
          official deductions.
        </p>
      </section>
      <section className="methodology-section" id="method-model">
        <span className="methodology-step">03 / VALUE MODEL</span>
        <h2>A rolling estimate of an estimate.</h2>
        <p>
          The regression target is Transfermarkt’s estimated market value at a valuation
          date—not a transfer fee, asking price, realized sale price, or ground-truth measure
          of player ability. The task is a rolling nowcast for players across available
          leagues, not a January forecast of future prices.
        </p>
        <div className="methodology-model-grid">
          <div>
            <b>Inputs</b>
            <p>
              Last strictly earlier estimated value, days since that valuation, age, and
              strictly earlier 365-day minutes, goals, assists and cards. No future
              appearances, current club, transfer fee, current/highest value or latest position
              is used.
            </p>
          </div>
          <div>
            <b>Chronological evaluation</b>
            <p>
              Train: 2013–2023 ({integer(458884)} rows). Validation/model selection: 2024 (
              {integer(45376)} rows). Untouched test: 2025 ({integer(45482)} rows). Earlier
              observations within 2025 may inform later 2025 nowcasts.
            </p>
          </div>
          <div>
            <b>Model and metric</b>
            <p>
              Gradient boosting with absolute-error loss, selected using validation data;
              compared against a previous-value baseline and linear regression. Test MAE: €
              {integer(Math.round(data.meta.model_mae_eur))}; previous-value baseline MAE:
              €537,817. Lower MAE is better, but a single overall error is not an uncertainty
              interval.
            </p>
          </div>
        </div>
        <p className="methodology-caveat">
          The estimate can differ from market reality and may reflect missing coverage. In the
          held-out set, 54.9% of rows have no observed appearance in the preceding 365 days;
          absence in this dataset is not proof of inactivity.
        </p>
        <p className="methodology-source">
          Full split, metrics and feature controls: reports/phase3/phase3_findings.md
        </p>
      </section>
      <section className="methodology-section limitations-section" id="limitations">
        <span className="methodology-step">04 / KNOWN LIMITATIONS</span>
        <h2>What this audit cannot tell you.</h2>
        <ul className="limitation-list">
          <li>
            <b>No inflation adjustment.</b> Recorded euros are nominal and are not adjusted
            across eras using an inflation index. Cross-era totals therefore compare nominal
            figures, not constant purchasing power.
          </li>
          <li>
            <b>Loans versus permanent transfers.</b> The source transfer table has no reliable
            transfer-type field. Zero-fee records are unclassified; a movement must not be
            assumed to be a permanent free signing.
          </li>
          <li>
            <b>Incomplete deal economics.</b> Recorded fees may omit or not separately identify
            add-ons, bonuses, sell-on clauses, wages and other employment costs. Totals are not
            full transfer costs or net spend.
          </li>
          <li>
            <b>Survivorship, history and missing joins.</b> Valuation and appearance coverage
            is selective; players with observable histories are easier to model. The club
            reference table is not exhaustive, and unmatched or absent appearance rows can
            distort apparent participation. The source has no publication/revision timestamps,
            so historical corrections and same-day availability cannot be fully verified.
          </li>
          <li>
            <b>Transfermarkt valuations are estimates.</b> They are not transaction prices or
            independent ground truth. A value gap is a descriptive comparison, not evidence of
            transfer success, failure, causation or misconduct.
          </li>
          <li>
            <b>Outcomes are incomplete.</b> Appearance coverage, injuries, contract length,
            wages, role, team context and future events are not fully represented. Correlations
            and model errors do not establish causation.
          </li>
        </ul>
      </section>
      <aside className="methodology-bottomline">
        <strong>Interpret the record, not the headline.</strong>
        <p>
          These methods describe what the source snapshot supports. Unknowns stay unknown;
          estimates stay estimates.
        </p>
      </aside>
    </article>
  );
}

function Overview({ data, onTab, onMethod, onCinema, cinemaTrigger, cinemaOpen }) {
  const [season, setSeason] = useState('all'),
    [club, setClub] = useState('631'),
    [detail, setDetail] = useState(false),
    [ledgerAll, setLedgerAll] = useState(false);
  const showAuditMotion = new URLSearchParams(location.search).get('showpiece') === 'data';
  const { reduced, compact } = useMotionPreferences();
  const heroDuration = motionDuration('--motion-duration-hero', 0.6);
  const heroEase = motionEasing('--motion-ease-out', 'cubic-bezier(0, 0, 0.2, 1)');
  const heroOffset = motionLength('--motion-distance-hero', 20);
  const clubs = useMemo(() => aggregateClubs(data.clubSeasons), [data]);
  const selectedClub = clubs.find((row) => String(row.club_id) === club);
  const filtered = data.clubSeasons.filter(
    (r) => season === 'all' || r.season === Number(season),
  );
  const ranked = aggregateClubs(filtered),
    selected = ranked.find((r) => String(r.club_id) === club),
    history = data.clubSeasons.filter((r) => String(r.club_id) === club);
  const seasons = [...new Set(data.clubSeasons.map((r) => r.season))].sort((a, b) => b - a);
  const auditTotals = data.clubSeasons.reduce(
    (acc, row) => ({
      movements: acc.movements + row.movement_records,
      zero: acc.zero + row.zero_fee_records,
      unknown: acc.unknown + row.unknown_fee_records,
      positive: acc.positive + row.positive_fee_records,
    }),
    { movements: 0, zero: 0, unknown: 0, positive: 0 },
  );
  const total = ranked.reduce((s, r) => s + (r.spend ?? 0), 0),
    movements = ranked.reduce((s, r) => s + r.movements, 0),
    unknown = ranked.reduce((s, r) => s + r.unknown, 0);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="status-dot" />
            THE TRANSFER AUDIT / NO HYPE. JUST FOOTBALL.
          </span>
          <motion.h1
            className="hero-question"
            initial={reduced || compact ? false : { opacity: 0, y: heroOffset }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced || compact ? 0 : heroDuration, ease: heroEase }}
          >
            <span>Where did Premier</span>
            <span>League transfer</span>
            <span>money go, and</span>
            <em>what did it buy?</em>
          </motion.h1>
          <motion.p
            initial={reduced || compact ? false : { opacity: 0, y: heroOffset }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reduced || compact ? 0 : heroDuration,
              delay: reduced || compact ? 0 : motionDuration('--motion-stagger-subhead', 0.2),
              ease: heroEase,
            }}
          >
            A fee is a fact. Value is an argument.
            <br />
            Fourteen seasons. Real fees. A closer look at the game.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={reduced || compact ? false : { opacity: 0, y: heroOffset }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reduced || compact ? 0 : heroDuration,
              delay: reduced || compact ? 0 : motionDuration('--motion-stagger-cta', 0.5),
              ease: heroEase,
            }}
          >
            <a className="primary" href="#club-audit">
              Follow the money <ArrowDownRight size={18} />
            </a>
            <button className="text-link" onClick={() => onTab('deals')}>
              Explore value gaps <ArrowUpRight size={16} />
            </button>
          </motion.div>
          <button className="cinema-launch" ref={cinemaTrigger} onClick={onCinema}>
            <span>▶</span>Play the matchday intro · skippable
          </button>
          <div className="hero-meta">
            <span>
              <ShieldCheck size={14} />
              No invented results
            </span>
            <span>2012/13 — 2025/26</span>
            <span>14 seasons</span>
          </div>
        </div>
        <div className="hero-media">
          <span className="street-sticker" aria-hidden="true">
            FEES ≠<br />
            FINISHES ↗
          </span>
          <span className="street-orbit" aria-hidden="true">
            ✳
          </span>
          <HeroVisual StaticPitch={StaticPitch} suspended={cinemaOpen} />
          <PhotoDeck />
        </div>
      </section>
      <div className="matchday-teaser">
        <b>€100M.</b>
        <div>
          <h3>THE BOARD HAS BACKED YOU. NOW DELIVER.</h3>
          <p>Three players. Your proposed fees. One model-based verdict.</p>
        </div>
        <button onClick={() => onTab('matchday')}>
          Take the director’s seat <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="ticker">
        <span>
          <i /> THE QUESTION
        </span>
        <strong>Where did Premier League transfer money go, and what did it buy?</strong>
        <span className="ticker-answer">
          Known fees are only one part of the evidence. <ArrowUpRight size={15} />
        </span>
      </div>
      {showAuditMotion ? (
        <Suspense
          fallback={<p className="loading-note">Loading exact-value data showpieces…</p>}
        >
          <AuditMotion data={data} onClose={() => (location.href = assetUrl('/'))} />
        </Suspense>
      ) : (
        <a
          href={assetUrl('/?showpiece=data')}
          className="data-motion-launch"
          aria-label="Open 14-season cumulative known recorded spend and findings"
        >
          Explore 14-season spend race &amp; findings <ArrowUpRight size={15} />
        </a>
      )}
      <section className="key-findings" id="key-findings" aria-labelledby="findings-title">
        <div className="key-findings-head">
          <div>
            <span className="eyebrow">THE QUICK READ / 30 SECONDS</span>
            <h2 id="findings-title">WHAT THE NUMBERS SAY.</h2>
          </div>
          <button className="text-link key-findings-method" onClick={onMethod}>
            Limitations and method <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="key-findings-grid">
          <article className="finding-tile">
            <span className="finding-index">01 / SCOPE</span>
            <strong>{integer(auditTotals.movements)}</strong>
            <h3>PL candidate movements</h3>
            <p>
              Candidate records, not verified permanent signings; transfer type is unavailable.
            </p>
          </article>
          <article className="finding-tile orange-tile">
            <span className="finding-index">02 / FEE COVERAGE</span>
            <strong>
              {integer(auditTotals.zero)} zero · {integer(auditTotals.unknown)} unknown
            </strong>
            <h3>{integer(auditTotals.positive)} positive-fee records</h3>
            <p>
              Zero and unknown are separate source states. A zero does not prove a free
              permanent transfer.
            </p>
          </article>
          <article className="finding-tile cobalt-tile">
            <span className="finding-index">03 / RECORDED SPEND</span>
            <strong>
              <ClubBadge
                clubId={clubs[0]?.club_id}
                name={clubs[0]?.club_name}
                size={16}
                nameAdjacent
              />{' '}
              {shortClub(clubs[0]?.club_name ?? 'N/A')} · {money(clubs[0]?.spend, 2)}
            </strong>
            <h3>Highest known incoming total</h3>
            <p>
              Across {integer(clubs[0]?.seasons ?? 0)} observed PL seasons. Nominal recorded
              fees—not total costs or a measure of sporting value.
            </p>
          </article>
          <article className="finding-tile model-tile">
            <span className="finding-index">04 / MODEL CHECK</span>
            <strong>€{integer(Math.round(data.meta.model_mae_eur))}</strong>
            <h3>2025 held-out value MAE</h3>
            <p>
              Transfermarkt value estimates, not fee predictions or transfer outcomes; this is
              not an uncertainty interval.
            </p>
          </article>
        </div>
      </section>
      <section className="audit-section" id="club-audit">
        <SectionHead eyebrow="01 / THE MONEY TRAIL" title="OPEN THE BOOKS.">
          <div className="filter-row">
            <span className="small-muted">
              <SlidersHorizontal size={14} />
              Season
            </span>
            <Select label="Season" value={season} onChange={setSeason}>
              <option value="all">All 14 seasons</option>
              {seasons.map((s) => (
                <option key={s} value={s}>
                  {seasonLabel(s)}
                </option>
              ))}
            </Select>
          </div>
        </SectionHead>
        <div className="kpis">
          <KPI
            label="KNOWN INCOMING FEES"
            value={total}
            format={(v) => money(v, 2)}
            note="Nominal euros · excludes unknown fees"
            icon={<ArrowUpRight />}
          />
          <KPI
            label="RECORDED MOVEMENTS"
            value={movements}
            format={(v) => integer(Math.round(v))}
            note="Includes unclassified zero-fee moves"
            icon={<Users />}
          />
          <KPI
            label="FEES UNKNOWN"
            value={(100 * unknown) / movements}
            format={(v) => `${v.toFixed(1)}%`}
            note={`${integer(unknown)} movements · never filled with zero`}
            icon={<ScanLine />}
          />
          <KPI
            label="SPEND × POINTS"
            value={
              season === 'all'
                ? data.meta.pooled_correlation
                : (data.correlations.find((r) => r.season === Number(season))
                    ?.pearson_spend_points ?? null)
            }
            format={(v) => v.toFixed(3)}
            note="Pearson correlation · not causation"
            icon={<Activity />}
          />
        </div>
        <div className="chart-grid">
          <Reveal className="panel" direction="left">
            <div className="panel-head">
              <div>
                <h3>THE BIG SPENDERS</h3>
                <p>
                  Highest known incoming fees ·{' '}
                  {season === 'all' ? 'all seasons' : seasonLabel(season)}
                </p>
              </div>
              <Tag>TOP 7</Tag>
            </div>
            <Suspense fallback={<ChartLoading />}>
              <SpendChart rows={ranked} selected={club} />
            </Suspense>
            <div className="panel-caption">
              <span className="legend-dot" />
              Recorded fees only. Fee totals do not measure sporting value.
            </div>
          </Reveal>
          <Reveal className="panel club-card" direction="right">
            <div className="panel-head">
              <div>
                <span className="eyebrow">CLUB REPORT CARD</span>
                <h3>UNDER THE SPOTLIGHT</h3>
              </div>
              <span className="corner-icon">
                <Target size={19} />
              </span>
            </div>
            <ClubPicker
              label="Club report card"
              value={club}
              onChange={setClub}
              options={clubs.map(({ club_id, club_name }) => ({
                club_id,
                club_name: shortClub(club_name),
              }))}
              allLabel="Select a club"
            />
            <div className="club-identity">
              <ClubBadge
                clubId={selectedClub?.club_id ?? club}
                name={selectedClub?.club_name ?? 'Club not recorded'}
                size={48}
                nameAdjacent
              />
              <div>
                <h3>{shortClub(selectedClub?.club_name ?? '')}</h3>
                <p>{season === 'all' ? 'Across available PL seasons' : seasonLabel(season)}</p>
              </div>
            </div>
            {selected ? (
              <>
                <div className="club-big">
                  {money(selected.spend, 2)}
                  <span>KNOWN RECORDED SPEND</span>
                </div>
                <div className="club-stats">
                  <div>
                    <strong>{integer(selected.points)}</strong>
                    <span>On-pitch points</span>
                  </div>
                  <div>
                    <strong>
                      {selected.movements
                        ? `${Math.round(100 * (1 - selected.unknown / selected.movements))}%`
                        : 'N/A'}
                    </strong>
                    <span>Fees observed</span>
                  </div>
                  <div>
                    <strong>{selected.seasons}</strong>
                    <span>PL seasons</span>
                  </div>
                </div>
                <div className="coverage-track">
                  <span
                    style={{
                      width: `${selected.movements ? 100 * (1 - selected.unknown / selected.movements) : 0}%`,
                    }}
                  />
                </div>
                <p className="small-muted">
                  {selected.unknown} fees unknown · {selected.zero} zero-fee moves unclassified
                </p>
              </>
            ) : (
              <div className="empty">No PL records for this club in the selected season.</div>
            )}
          </Reveal>
        </div>
        <div className="chart-grid lower">
          <Reveal className="panel" direction="left">
            <div className="panel-head">
              <div>
                <h3>DOES MONEY BUY POINTS?</h3>
                <p className="club-heading-label">
                  <ClubBadge
                    clubId={selectedClub?.club_id}
                    name={selectedClub?.club_name}
                    size={16}
                    nameAdjacent
                  />{' '}
                  {shortClub(selectedClub?.club_name ?? '')} · full available history
                </p>
              </div>
              <div className="chart-legend">
                <span>
                  <i />
                  Recorded spend (fees)
                </span>
                <span>
                  <i />
                  Points
                </span>
              </div>
            </div>
            <Suspense fallback={<ChartLoading />}>
              <TrendChart rows={history} />
            </Suspense>
            <button className="subtle-button" onClick={() => setDetail(!detail)}>
              {detail ? 'Hide' : 'View'} exact season values <ChevronDown size={13} />
            </button>
            {detail && (
              <div className="table-scroll">
                <table>
                  <caption className="sr-only">Selected club season values</caption>
                  <thead>
                    <tr>
                      <th>Season</th>
                      <th>Known fees</th>
                      <th>Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...history]
                      .sort((a, b) => b.season - a.season)
                      .map((r) => (
                        <tr key={r.season}>
                          <td>{seasonLabel(r.season)}</td>
                          <td>{money(r.known_recorded_spend_eur, 2)}</td>
                          <td>{r.on_pitch_points}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Reveal>
          <Reveal className="finding-card">
            <span className="eyebrow">THE ANALYST'S TAKE / 001</span>
            <h3>
              THE BIGGEST
              <br />
              SPENDER LEADS
              <br />
              <span>THE FEE LEDGER.</span>
            </h3>
            <p>
              <ClubBadge
                clubId={clubs[0]?.club_id}
                name={clubs[0]?.club_name}
                size={16}
                nameAdjacent
              />{' '}
              {shortClub(clubs[0]?.club_name ?? 'No club')} leads recorded incoming fees across
              the full audit. But fees alone don’t measure value, impact or a club’s return.
            </p>
            <button className="text-link" onClick={() => onTab('deals')}>
              Look beyond the price tag <ArrowUpRight size={16} />
            </button>
            <span className="finding-watermark" aria-hidden="true">
              €
            </span>
          </Reveal>
        </div>
        <Reveal className="panel ranking">
          <div className="panel-head">
            <div>
              <h3>THE CLUB LEDGER</h3>
              <p>Ranked by known recorded fees</p>
            </div>
            <Tag>{ranked.length} CLUBS</Tag>
          </div>
          <div className="table-scroll">
            <table>
              <caption className="sr-only">Club spending ranking for selected seasons</caption>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Club</th>
                  <th>Known fees</th>
                  <th>Points</th>
                  <th>Unknown fees</th>
                  <th>PL seasons</th>
                </tr>
              </thead>
              <tbody>
                {(ledgerAll ? ranked : ranked.slice(0, 10)).map((r, i) => (
                  <tr
                    key={r.club_id}
                    className={String(r.club_id) === club ? 'selected-row' : ''}
                  >
                    <td className="muted">{String(i + 1).padStart(2, '0')}</td>
                    <td>
                      <button
                        className="table-club"
                        onClick={() => setClub(String(r.club_id))}
                      >
                        <ClubBadge
                          clubId={r.club_id}
                          name={r.club_name}
                          size={16}
                          nameAdjacent
                        />
                        {shortClub(r.club_name)}
                        <ArrowUpRight size={12} />
                      </button>
                    </td>
                    <td className="number">{money(r.spend, 2)}</td>
                    <td>{integer(r.points)}</td>
                    <td>
                      {r.unknown} / {r.movements}
                    </td>
                    <td>{r.seasons}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ranked.length > 10 && (
            <button className="ledger-expand" onClick={() => setLedgerAll(!ledgerAll)}>
              {ledgerAll ? 'Show top 10' : `View all ${ranked.length} clubs`}
              <ChevronDown size={13} />
            </button>
          )}
        </Reveal>
        <Note>
          Known fees are not total costs. Wages, add-ons, sale proceeds and inflation are
          excluded. Points are calculated from match results, without deductions. All-season
          totals span different numbers of PL seasons.
        </Note>
      </section>
    </>
  );
}
function KPI({ label, value, format, note, icon }) {
  return (
    <Reveal className="kpi">
      <div>
        <span>{label}</span>
        {icon}
      </div>
      <AnimatedNumber value={value} format={format} />
      <p>{note}</p>
    </Reveal>
  );
}
function ChartLoading() {
  return <div className="chart-loading">Loading chart…</div>;
}
function ProfileTrigger({ playerId, name, onOpen, supplementalTwin }) {
  return playerId == null ? (
    <>{name}</>
  ) : (
    <button
      type="button"
      className="profile-open-link"
      aria-label={`View data profile for ${name}`}
      onClick={() => onOpen(playerId, supplementalTwin)}
    >
      {name}
    </button>
  );
}
function PageTitle({ index, title, accent, description, tag }) {
  return (
    <section className="page-title">
      <span className="eyebrow">{index} / RECRUITMENT INTELLIGENCE</span>
      <div>
        <h1>
          {title}
          <br />
          <span>{accent}</span>
        </h1>
        <Tag green>{tag}</Tag>
      </div>
      <p>{description}</p>
    </section>
  );
}
function Deals({ data, onOpenProfile }) {
  const [search, setSearch] = useState(''),
    [club, setClub] = useState('all'),
    [mode, setMode] = useState('positive'),
    [limit, setLimit] = useState(18);
  const clubs = Array.from(
    new Map(
      data.transfers.map((row) => [
        String(row.to_club_id),
        { club_id: row.to_club_id, club_name: row.to_club_name },
      ]),
    ).values(),
  ).sort((a, b) => a.club_name.localeCompare(b.club_name));
  const eligible = data.transfers.filter((r) => r.score_status === 'eligible_value_gap');
  let rows = data.transfers.filter(
    (r) =>
      r.player_name.toLowerCase().includes(search.toLowerCase()) &&
      (club === 'all' || String(r.to_club_id) === String(club)),
  );
  rows = rows
    .filter((r) =>
      mode === 'unscored'
        ? r.score_status !== 'eligible_value_gap'
        : r.score_status === 'eligible_value_gap' &&
          (mode === 'positive' ? r.value_gap_score > 0 : r.value_gap_score < 0),
    )
    .sort((a, b) =>
      mode === 'positive'
        ? b.value_gap_score - a.value_gap_score
        : mode === 'negative'
          ? a.value_gap_score - b.value_gap_score
          : a.player_name.localeCompare(b.player_name),
    );
  return (
    <>
      <PageTitle
        index="02"
        title="PRICE TAG."
        accent="REALITY CHECK."
        tag="CALENDAR 2025"
        description="The fee-versus-model gap question, without unsupported verdicts. Compare recorded fees with model-estimated value using strictly earlier player information."
      />
      <Note>
        A model gap is a descriptive comparison, not evidence of transfer success, failure or
        misconduct. The fee is an observed transaction cost, not a verified pre-transfer asking
        price. Loans remain unclassified.
      </Note>
      <div className="mini-stats">
        <span>
          <b>{eligible.length}</b> scored movements
        </span>
        <span>
          <b>{data.transfers.length - eligible.length}</b> not scored
        </span>
        <span>
          <b>{money(data.meta.model_mae_eur, 0)}</b> overall model MAE
        </span>
        <span>
          <b>{money(data.meta.high_value_mae_eur, 2)}</b> MAE above €10M
        </span>
      </div>
      <div className="toolbar">
        <div className="segmented">
          {[
            ['positive', 'Below model value'],
            ['negative', 'Above model value'],
            ['unscored', 'Not scored'],
          ].map(([id, label]) => (
            <button
              className={mode === id ? 'active' : ''}
              onClick={() => {
                setMode(id);
                setLimit(18);
              }}
              key={id}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setLimit(18);
            }}
          />
          <ClubPicker
            label="Buying club"
            value={club}
            onChange={(v) => {
              setClub(v);
              setLimit(18);
            }}
            options={clubs}
            allLabel="All buying clubs"
          />
        </div>
      </div>
      <div className="results-label">
        {rows.length} MOVEMENTS{' '}
        <span>Score = 100 × (model value − fee) / max(model value, fee)</span>
      </div>
      <div className="deal-grid">
        {rows.slice(0, limit).map((r, i) => (
          <PlayerFlipCard
            className="deal-card"
            key={r.record_id}
            back={
              <>
                <span className="eyebrow">THE INPUT AUDIT</span>
                <h3>{r.player_name}</h3>{' '}
                <dl className="input-details">
                  <dt>Transfer date</dt>
                  <dd>{r.feature_date.slice(0, 10)}</dd>
                  <dt>Earlier valuation</dt>
                  <dd>{r.previous_value_date?.slice(0, 10) ?? 'Missing'}</dd>
                  <dt>Previous value</dt>
                  <dd>{money(r.previous_value_eur, 2)}</dd>
                  <dt>Earlier 365d minutes</dt>
                  <dd>{integer(r.minutes_365d)}</dd>
                  <dt>Latest appearance</dt>
                  <dd>{r.last_appearance_date?.slice(0, 10) ?? 'Missing'}</dd>
                  <dt>Transfer type</dt>
                  <dd>Unknown</dd>
                </dl>
                <p className="small-muted">
                  Player inputs precede the transfer day. The fee is an observed cost, not a
                  verified advance quote.
                </p>
              </>
            }
          >
            <PlayerPhoto name={r.player_name} className="deal-portrait" />
            <div className="deal-top">
              <span className="deal-club-label">
                <ClubBadge
                  clubId={r.to_club_id}
                  name={r.to_club_name}
                  size={16}
                  nameAdjacent
                />
                {r.to_club_name}
              </span>
              <span className="rank-no">{String(i + 1).padStart(2, '0')}</span>
            </div>
            <h3>
              <ProfileTrigger
                playerId={r.player_id}
                name={r.player_name}
                onOpen={onOpenProfile}
              />
            </h3>
            <p className="small-muted deal-club-route">
              <ClubBadge
                clubId={r.from_club_id}
                name={r.from_club_name}
                size={16}
                nameAdjacent
              />
              {r.from_club_name} <ArrowRight size={11} aria-hidden="true" />
              <ClubBadge clubId={r.to_club_id} name={r.to_club_name} size={16} nameAdjacent />
              {r.to_club_name}
            </p>
            {r.value_gap_score != null ? (
              <>
                <div className={'gap-score ' + (r.value_gap_score > 0 ? 'lime' : 'warm')}>
                  {r.value_gap_score > 0 ? '+' : ''}
                  {r.value_gap_score.toFixed(1)}
                  <span>VALUE-GAP SCORE</span>
                </div>
                <div className="deal-values">
                  <div>
                    <small>Recorded fee</small>
                    <strong>{money(r.transfer_fee, 2)}</strong>
                  </div>
                  <div>
                    <small>Model value</small>
                    <strong>{money(r.predicted_value_eur, 2)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <div className="unscored">
                <ShieldCheck size={18} />
                {r.score_status.replaceAll('_', ' ')}
              </div>
            )}
          </PlayerFlipCard>
        ))}
      </div>
      {!rows.length && <Empty />}
      {rows.length > limit && (
        <button className="load-more" onClick={() => setLimit(limit + 18)}>
          Show 18 more movements <ArrowRight size={15} />
        </button>
      )}
      <Note>
        Scores require a positive fee, a prior valuation no older than 365 days, valid age and
        450 observed minutes. Thresholds are heuristics, not confidence intervals. Missing data
        can remain even when a record passes.
      </Note>
    </>
  );
}
function Twins({ onOpenProfile }) {
  const [pool, setPool] = useState(null),
    [error, setError] = useState(''),
    [search, setSearch] = useState(''),
    [id, setId] = useState(418560),
    [compare, setCompare] = useState(null);
  useEffect(() => {
    fetch(assetUrl('/data/twins.json'))
      .then((r) => {
        if (!r.ok) throw new Error('Twin profiles could not be loaded.');
        return r.json();
      })
      .then((d) => setPool(d.profiles))
      .catch((e) => setError(e.message));
  }, []);
  const q = pool?.find((r) => r.player_id === id),
    matches = useMemo(() => (pool ? findTwins(pool, id) : []), [pool, id]);
  const twin = matches.find((r) => r.player_id === compare) ?? matches[0];
  const choices =
    pool
      ?.filter((r) => r.player_name.toLowerCase().includes(search.toLowerCase()))
      .slice(0, 30) ?? [];
  return (
    <>
      <PageTitle
        index="03"
        title="SIMILAR NUMBERS."
        accent="DIFFERENT NAMES."
        tag="AS OF 01 JAN 2025"
        description="Find a statistical neighbour. Four standardized per-90 stats. Cosine similarity. No claim of identical ability."
      />
      {error ? (
        <Note>{error}</Note>
      ) : !pool ? (
        <ChartLoading />
      ) : (
        <>
          <div className="twin-layout">
            <Reveal className="panel player-picker">
              <div className="panel-head">
                <h3>CHOOSE YOUR PLAYER</h3>
                <Tag>{integer(pool.length)}</Tag>
              </div>
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder="Search Haaland, Salah…"
              />
              <p className="small-muted">900+ observed minutes · preceding 365 days</p>
              <div className="player-options">
                {choices.map((p) => (
                  <button
                    key={p.player_id}
                    className={id === p.player_id ? 'selected' : ''}
                    onClick={() => {
                      setId(p.player_id);
                      setCompare(null);
                    }}
                  >
                    <span className="initial">{p.player_name.charAt(0)}</span>
                    <span>
                      {p.player_name}
                      <small>{integer(p.minutes_365d)} observed minutes</small>
                    </span>
                    {id === p.player_id ? <Check size={15} /> : <ArrowUpRight size={13} />}
                  </button>
                ))}
                {!choices.length && <Empty />}
                {choices.length === 30 && (
                  <p className="small-muted">Showing 30 names. Refine your search.</p>
                )}
              </div>
            </Reveal>
            <div className="twin-results">
              <div className="panel twin-feature">
                <div>
                  <span className="eyebrow">REFERENCE PLAYER</span>
                  {q && (
                    <h2>
                      <ProfileTrigger
                        playerId={q.player_id}
                        name={q.player_name}
                        onOpen={onOpenProfile}
                        supplementalTwin={q}
                      />
                    </h2>
                  )}
                  <p className="muted">
                    {integer(q?.minutes_365d)} observed minutes. Not league-adjusted.
                  </p>
                </div>
                <span className="large-outline" aria-hidden="true">
                  ↔
                </span>
              </div>
              <div className="results-label">
                CLOSEST STATISTICAL NEIGHBOURS <span>Cosine is not a match probability</span>
              </div>
              {matches.map((p, i) => (
                <button
                  key={p.player_id}
                  className={'twin-match ' + (twin?.player_id === p.player_id ? 'chosen' : '')}
                  onClick={() => setCompare(p.player_id)}
                >
                  <span className="rank-no">0{i + 1}</span>
                  <span className="twin-name">
                    {p.player_name}
                    <small>{integer(p.minutes_365d)} observed minutes</small>
                  </span>
                  <strong>{p.similarity.toFixed(4)}</strong>
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </div>
          </div>
          {q && twin && (
            <Reveal className="panel comparison">
              <div>
                <span className="eyebrow">HEAD TO HEAD / PER 90</span>
                <h3>
                  <ProfileTrigger
                    playerId={q.player_id}
                    name={q.player_name}
                    onOpen={onOpenProfile}
                    supplementalTwin={q}
                  />{' '}
                  <span className="muted">vs</span>{' '}
                  <ProfileTrigger
                    playerId={twin.player_id}
                    name={twin.player_name}
                    onOpen={onOpenProfile}
                    supplementalTwin={twin}
                  />
                </h3>
                <p className="small-muted">
                  Radar is pair-normalized for display only. Actual cosine uses population
                  z-scores.
                </p>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Per-90 stat</th>
                        <th>{q.player_name}</th>
                        <th>{twin.player_name}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['goals_per90', 'Goals'],
                        ['assists_per90', 'Assists'],
                        ['yellow_cards_per90', 'Yellow cards'],
                        ['red_cards_per90', 'Red cards'],
                      ].map(([key, label]) => (
                        <tr key={key}>
                          <td>{label}</td>
                          <td className="lime">{q[key].toFixed(3)}</td>
                          <td>{twin[key].toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <Suspense fallback={<ChartLoading />}>
                <TwinRadar player={q} twin={twin} />
              </Suspense>
            </Reveal>
          )}
          <Note>
            This is attacking/disciplinary resemblance, not a complete style twin. No passing,
            pressing, defensive actions, historical position or league-strength adjustment.
            Sparse red cards can dominate. The pool is dated, not a current recruitment feed.
          </Note>
        </>
      )}
    </>
  );
}
function January({ data, saved, setSaved, onOpenProfile }) {
  const [budget, setBudget] = useState(30),
    [age, setAge] = useState(35),
    [search, setSearch] = useState(''),
    [limit, setLimit] = useState(15);
  const rows = useMemo(
    () => januaryCandidates(data.january, { budget, maxAge: age, search }),
    [data, budget, age, search],
  );
  const shortlist = data.january.filter((p) => saved.includes(p.player_id));
  function download() {
    const csv = watchlistCSV(shortlist);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'january-2025-watchlist.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <PageTitle
        index="04"
        title="THE JANUARY"
        accent="RECRUITMENT LAB."
        tag="HISTORICAL SIMULATION · 2025"
        description="A watchlist using information strictly before 1 January 2025. Screen model uplift against the last observed valuation—not an asking price."
      />
      <Note>
        This is not current signing advice. The snapshot cannot support January 2027
        recommendations. No availability, contract, wage or actual asking-price information is
        supplied.
      </Note>
      <div className="january-layout">
        <aside className="panel filters">
          <span className="eyebrow">SET YOUR BRIEF</span>
          <h3>SCOUTING FILTERS</h3>
          <label className="slider-label" htmlFor="budget">
            Prior valuation ceiling <strong>{money(budget * 1e6, 0)}</strong>
          </label>
          <input
            id="budget"
            type="range"
            min="1"
            max="100"
            value={budget}
            onChange={(e) => {
              setBudget(+e.target.value);
              setLimit(15);
            }}
          />
          <div className="range-ends">
            <span>€1M</span>
            <span>€100M</span>
          </div>
          <label className="slider-label" htmlFor="age">
            Maximum age <strong>{age}</strong>
          </label>
          <input
            id="age"
            type="range"
            min="18"
            max="45"
            value={age}
            onChange={(e) => {
              setAge(+e.target.value);
              setLimit(15);
            }}
          />
          <div className="range-ends">
            <span>18</span>
            <span>45</span>
          </div>
          <hr />
          <span className="eyebrow">YOUR WATCHLIST</span>
          <div className="watch-count">
            {saved.length}
            <small>players saved this session</small>
          </div>
          {shortlist.map((p) => (
            <div className="saved-player" key={p.player_id}>
              <span>{p.player_name}</span>
              <button
                aria-label={`Remove ${p.player_name}`}
                onClick={() => setSaved(saved.filter((x) => x !== p.player_id))}
              >
                <X size={13} />
              </button>
            </div>
          ))}
          <button className="primary export" disabled={!saved.length} onClick={download}>
            Export watchlist <Download size={14} />
          </button>
          <p className="small-muted">Screening only. Estimates are not acquisition costs.</p>
        </aside>
        <div>
          <div className="toolbar">
            <div className="results-label">
              {rows.length} MATCHING PROFILES<span>Sorted by model uplift in EUR</span>
            </div>
            <SearchBox
              value={search}
              onChange={(v) => {
                setSearch(v);
                setLimit(15);
              }}
            />
          </div>
          <div className="january-cards">
            {rows.slice(0, limit).map((p, i) => (
              <Reveal className="scout-card" key={p.player_id}>
                <div className="scout-top">
                  <span className="rank-no">{String(i + 1).padStart(2, '0')}</span>
                  <button
                    className={'save-button ' + (saved.includes(p.player_id) ? 'saved' : '')}
                    onClick={() =>
                      setSaved(
                        saved.includes(p.player_id)
                          ? saved.filter((x) => x !== p.player_id)
                          : [...saved, p.player_id],
                      )
                    }
                    aria-label={`${saved.includes(p.player_id) ? 'Remove' : 'Save'} ${p.player_name}`}
                    aria-pressed={saved.includes(p.player_id)}
                  >
                    {saved.includes(p.player_id) ? <Check size={15} /> : <span>+</span>}
                  </button>
                </div>
                <h3>
                  <ProfileTrigger
                    playerId={p.player_id}
                    name={p.player_name}
                    onOpen={onOpenProfile}
                  />
                </h3>
                <p className="small-muted">
                  {Math.floor(p.age_years)} years · {integer(p.minutes_365d)} observed min
                </p>
                <p className="last-club">
                  Last observed:{' '}
                  {p.last_observed_club_id != null && (
                    <ClubBadge
                      clubId={p.last_observed_club_id}
                      name={p.last_observed_club}
                      size={16}
                      nameAdjacent
                    />
                  )}{' '}
                  {p.last_observed_club ?? 'club not in directory'}
                </p>
                <div className="deal-values">
                  <div>
                    <small>Earlier valuation</small>
                    <strong>{money(p.previous_value_eur, 2)}</strong>
                  </div>
                  <div>
                    <small>Model estimate</small>
                    <strong>{money(p.predicted_value_eur, 2)}</strong>
                  </div>
                </div>
                <div className={'uplift ' + (p.model_uplift_eur >= 0 ? 'lime' : 'warm')}>
                  {p.model_uplift_eur >= 0 ? '+' : ''}
                  {money(p.model_uplift_eur, 2)}
                  <span>MODEL UPLIFT · NOT SAVINGS</span>
                </div>
              </Reveal>
            ))}
          </div>
          {!rows.length && <Empty />}
          {rows.length > limit && (
            <button className="load-more" onClick={() => setLimit(limit + 15)}>
              Show 15 more profiles <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
      <Note>
        The shortlist uses 900 observed minutes, valid age and a prior valuation no older than
        365 days. Earlier valuations, known minutes and player age inform the frozen model. The
        model’s uplift is not a guaranteed future increase or a feasible transfer discount.
      </Note>
    </>
  );
}
function Empty() {
  return (
    <div className="empty">
      <Search size={24} />
      <h3>No matching records.</h3>
      <p>Try a different name or loosen the filters.</p>
    </div>
  );
}
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <EffectsModeProvider>
      <PortraitProvider>
        <App />
      </PortraitProvider>
    </EffectsModeProvider>
  </MotionConfig>,
);
