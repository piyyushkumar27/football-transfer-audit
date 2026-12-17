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
import { Reveal, AnimatedNumber, PlayerFlipCard, useMotionPreferences } from './Motion';
import HeroVisual from './HeroVisual';
import { PortraitProvider, PlayerPhoto, PhotoDeck } from './PlayerPhotos';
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
import './style.css';
import './wow.css';
import './editorial.css';
import './street.css';
import './vibrant-findings.css';
import StreetEnergy from './StreetEnergy';
const Matchday = lazy(() => import('./Wow'));
const Cinema = lazy(() => import('./Wow').then((m) => ({ default: m.Cinema })));
const SpendChart = lazy(() => import('./Charts').then((m) => ({ default: m.SpendChart })));
const TrendChart = lazy(() => import('./Charts').then((m) => ({ default: m.TrendChart })));
const TwinRadar = lazy(() => import('./Charts').then((m) => ({ default: m.TwinRadar })));
const tabs = [
  ['overview', 'The audit'],
  ['deals', 'Value gaps'],
  ['twins', 'Twin finder'],
  ['january', 'January lab'],
  ['matchday', 'Matchday'],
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
function App() {
  const { reduced } = useMotionPreferences();
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [tab, setTab] = useState(() =>
      new URLSearchParams(location.search).has('director') ? 'matchday' : 'overview',
    ),
    [mobile, setMobile] = useState(false),
    [method, setMethod] = useState(false),
    [saved, setSaved] = useState([]),
    [cinema, setCinema] = useState(false);
  const cinemaTrigger = useRef(null);
  const closeCinema = useCallback(() => {
    setCinema(false);
    setTimeout(() => cinemaTrigger.current?.focus({ preventScroll: true }), 0);
  }, []);
  useEffect(() => {
    fetch('/data/audit.json')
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
          <div className="loading">
            <Activity />
            <p>Opening the books…</p>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              className="tab-view"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -6 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
            >
              {tab === 'overview' ? (
                <Overview
                  data={data}
                  onTab={changeTab}
                  onMethod={openMethod}
                  onCinema={() => setCinema(true)}
                  cinemaTrigger={cinemaTrigger}
                  cinemaOpen={cinema}
                />
              ) : tab === 'deals' ? (
                <Deals data={data} />
              ) : tab === 'twins' ? (
                <Twins />
              ) : tab === 'matchday' ? (
                <Suspense fallback={<ChartLoading />}>
                  <Matchday data={data} />
                </Suspense>
              ) : (
                <January data={data} saved={saved} setSaved={setSaved} />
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
              I'm Piyush, a 19-year-old BSc Maths student building evidence-first data
              analysis. This project follows the money—and makes the limitations visible.
            </p>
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
                  exclude deductions. Model gaps are not proof of waste or fraud.
                </p>
              </Reveal>
            </div>
            <p className="muted">
              Contact and résumé links will be added in the portfolio phase.
            </p>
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
        <button
          onClick={() => {
            setMethod(true);
            setTimeout(() => document.querySelector('.method')?.scrollIntoView(), 0);
          }}
        >
          Sources & methodology <ArrowUpRight size={13} />
        </button>
        <p className="photo-credit">
          Player portraits are illustrative source images, not historical match evidence.{' '}
          <a href="/data/portraits.json" target="_blank" rel="noreferrer">
            Photo sources ↗
          </a>
        </p>
      </footer>
    </>
  );
}
function Overview({ data, onTab, onMethod, onCinema, cinemaTrigger, cinemaOpen }) {
  const [season, setSeason] = useState('all'),
    [club, setClub] = useState('631'),
    [detail, setDetail] = useState(false),
    [ledgerAll, setLedgerAll] = useState(false);
  const clubs = useMemo(() => aggregateClubs(data.clubSeasons), [data]);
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
          <h1 className="hero-question">
            <span>Where did Premier</span>
            <span>League transfer</span>
            <span>money go, and</span>
            <em>what did it buy?</em>
          </h1>
          <p>
            A fee is a fact. Value is an argument.
            <br />
            Fourteen seasons. Real fees. A closer look at the game.
          </p>
          <div className="hero-actions">
            <a className="primary" href="#club-audit">
              Follow the money <ArrowDownRight size={18} />
            </a>
            <button className="text-link" onClick={() => onTab('deals')}>
              Explore value gaps <ArrowUpRight size={16} />
            </button>
          </div>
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
          Spending ≠ waste. We audit the evidence. <ArrowUpRight size={15} />
        </span>
      </div>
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
              {shortClub(clubs[0]?.club_name ?? 'N/A')} · {money(clubs[0]?.spend, 2)}
            </strong>
            <h3>Highest known incoming total</h3>
            <p>
              Across {integer(clubs[0]?.seasons ?? 0)} observed PL seasons. Nominal recorded
              fees—not net spend or waste.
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
          <Reveal className="panel">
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
              Recorded fees only. More spend does not mean more waste.
            </div>
          </Reveal>
          <Reveal className="panel club-card">
            <div className="panel-head">
              <div>
                <span className="eyebrow">CLUB REPORT CARD</span>
                <h3>UNDER THE SPOTLIGHT</h3>
              </div>
              <span className="corner-icon">
                <Target size={19} />
              </span>
            </div>
            <Select label="Club report card" value={club} onChange={setClub}>
              {clubs.map((c) => (
                <option key={c.club_id} value={c.club_id}>
                  {c.club_name}
                </option>
              ))}
            </Select>
            <div className="club-identity">
              <div className="club-monogram">
                {shortClub(clubs.find((c) => String(c.club_id) === club)?.club_name ?? '')
                  .split(' ')
                  .map((x) => x[0])
                  .join('')
                  .slice(0, 3)}
              </div>
              <div>
                <h3>
                  {shortClub(clubs.find((c) => String(c.club_id) === club)?.club_name ?? '')}
                </h3>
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
          <Reveal className="panel">
            <div className="panel-head">
              <div>
                <h3>DOES MONEY BUY POINTS?</h3>
                <p>
                  {shortClub(clubs.find((c) => String(c.club_id) === club)?.club_name ?? '')} ·
                  full available history
                </p>
              </div>
              <div className="chart-legend">
                <span>
                  <i />
                  Fees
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
              SPENDER ISN’T
              <br />
              AUTOMATICALLY
              <br />
              <span>
                THE BIGGEST
                <br />
                WASTER.
              </span>
            </h3>
            <p>
              Chelsea leads recorded incoming fees across the full audit. But fees alone don’t
              measure value, impact or a club’s return.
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
              <p>Ranked by known recorded fees—not waste</p>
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
function Deals({ data }) {
  const [search, setSearch] = useState(''),
    [club, setClub] = useState('all'),
    [mode, setMode] = useState('positive'),
    [limit, setLimit] = useState(18);
  const clubs = [...new Set(data.transfers.map((r) => r.to_club_name))].sort();
  const eligible = data.transfers.filter((r) => r.score_status === 'eligible_value_gap');
  let rows = data.transfers.filter(
    (r) =>
      r.player_name.toLowerCase().includes(search.toLowerCase()) &&
      (club === 'all' || r.to_club_name === club),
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
        description="The ‘steals & scams’ question, without the unsupported verdicts. Compare agreed fees with model-estimated value using strictly earlier player information."
      />
      <Note>
        A model gap is not proof of a bargain, waste or fraud. The fee is an observed
        transaction cost, not a verified pre-transfer asking price. Loans remain unclassified.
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
          <Select
            label="Buying club"
            value={club}
            onChange={(v) => {
              setClub(v);
              setLimit(18);
            }}
          >
            <option value="all">All buying clubs</option>
            {clubs.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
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
              <span className="small-muted">{r.to_club_name.toUpperCase()}</span>
              <span className="rank-no">{String(i + 1).padStart(2, '0')}</span>
            </div>
            <h3>{r.player_name}</h3>
            <p className="small-muted">
              {r.from_club_name} <ArrowRight size={11} /> {r.to_club_name}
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
function Twins() {
  const [pool, setPool] = useState(null),
    [error, setError] = useState(''),
    [search, setSearch] = useState(''),
    [id, setId] = useState(418560),
    [compare, setCompare] = useState(null);
  useEffect(() => {
    fetch('/data/twins.json')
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
                  <h2>{q?.player_name}</h2>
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
                  {q.player_name} <span className="muted">vs</span> {twin.player_name}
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
function January({ data, saved, setSaved }) {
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
                <h3>{p.player_name}</h3>
                <p className="small-muted">
                  {Math.floor(p.age_years)} years · {integer(p.minutes_365d)} observed min
                </p>
                <p className="last-club">
                  Last observed: {p.last_observed_club ?? 'club not in directory'}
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
    <PortraitProvider>
      <App />
    </PortraitProvider>
  </MotionConfig>,
);
