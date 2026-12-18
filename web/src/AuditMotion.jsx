import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { ArrowRight, Play, Pause, X } from 'lucide-react';
import { aggregateClubs, integer, money, seasonLabel } from './analytics';
import { buildSpendRace } from './spend-race';
import { useMotionPreferences, useSharedInterval } from './Motion';
import ClubBadge from './ClubBadge';
import './audit-motion.css';

function sumFeeTotals(rows) {
  return rows.reduce(
    (totals, row) => ({
      movements: totals.movements + row.movement_records,
      positive: totals.positive + row.positive_fee_records,
      zero: totals.zero + row.zero_fee_records,
      unknown: totals.unknown + row.unknown_fee_records,
      invalid: totals.invalid + row.invalid_fee_records,
    }),
    { movements: 0, positive: 0, zero: 0, unknown: 0, invalid: 0 },
  );
}
function BarRace({ rows }) {
  const race = useMemo(() => buildSpendRace(rows), [rows]);
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.1 });
  const { effectsMode } = useMotionPreferences();
  const [tabVisible, setTabVisible] = useState(!document.hidden);
  const lastIndex = Math.max(0, race.frames.length - 1);
  const frame = race.frames[frameIndex] ?? { season: race.seasons[0] ?? 2012, clubs: [] };
  const leaders = frame.clubs.filter((club) => club.spend != null).slice(0, 7);
  const maxSpend = Math.max(...leaders.map((club) => club.spend ?? 0), 1);
  const playingEnabled = playing && inView && tabVisible && effectsMode === 'full';

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  useEffect(() => {
    if (effectsMode !== 'full' || frameIndex >= lastIndex) setPlaying(false);
  }, [effectsMode, frameIndex, lastIndex]);
  useSharedInterval(
    () => setFrameIndex((current) => Math.min(lastIndex, current + 1)),
    1250,
    playingEnabled,
  );

  function togglePlay() {
    if (effectsMode !== 'full') return;
    if (playing) setPlaying(false);
    else {
      if (frameIndex >= lastIndex) setFrameIndex(0);
      setPlaying(true);
    }
  }
  return (
    <section
      className="spend-race"
      ref={ref}
      aria-labelledby="spend-race-title"
      data-race-matches-static={String(race.matchesStatic)}
    >
      <div className="audit-motion-section-head">
        <div>
          <span className="eyebrow">14-SEASON CUMULATIVE BAR RACE</span>
          <h3 id="spend-race-title">Known recorded incoming spend</h3>
          <p>
            Gross known recorded fees accumulated through each season. This dataset does not
            provide club outflow fees, so net spend is not calculated.
          </p>
        </div>
        <div className="race-controls">
          <button type="button" onClick={togglePlay} disabled={effectsMode !== 'full'}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause race' : 'Play race'}
          </button>
          <button
            type="button"
            aria-label="Previous race season"
            onClick={() => setFrameIndex((current) => Math.max(0, current - 1))}
            disabled={frameIndex === 0}
          >
            <ArrowRight size={14} className="race-previous" />
          </button>
          <button
            type="button"
            aria-label="Next race season"
            onClick={() => setFrameIndex((current) => Math.min(lastIndex, current + 1))}
            disabled={frameIndex === lastIndex}
          >
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
      {effectsMode !== 'full' && (
        <p className="audit-motion-mode-note">
          Effects {effectsMode === 'off' ? 'Off' : 'Reduced'}: use the season slider or arrow
          controls for a static frame; autoplay is paused.
        </p>
      )}
      <div className="race-frame-heading" aria-live="polite">
        <strong>{seasonLabel(frame.season)}</strong>
        <span>Cumulative through {seasonLabel(frame.season)}</span>
      </div>
      <div
        className="race-bars"
        aria-label={`Top seven clubs through ${seasonLabel(frame.season)}`}
      >
        {leaders.map((club, index) => (
          <div className="race-bar-row" key={club.club_id} data-rank={index + 1}>
            <span className="race-club-name">
              <ClubBadge clubId={club.club_id} name={club.club_name} size={24} nameAdjacent />
              <span>{club.club_name}</span>
            </span>
            <div className="race-bar-track" aria-hidden="true">
              <span
                className="race-bar-fill"
                style={{ width: `${Math.max(0, (club.spend / maxSpend) * 100)}%` }}
              />
            </div>
            <strong className="race-bar-value">{money(club.spend, 2)}</strong>
            <small className="race-unknown-share">
              {integer(club.unknown)} unknown / {integer(club.movements)} movements
              {club.unknownShare == null ? '' : ` · ${(club.unknownShare * 100).toFixed(1)}%`}
            </small>
          </div>
        ))}
      </div>
      <label className="race-scrubber-label" htmlFor="spend-race-season">
        Season: {seasonLabel(frame.season)}
      </label>
      <input
        id="spend-race-season"
        className="race-scrubber"
        type="range"
        min="0"
        max={lastIndex}
        step="1"
        value={frameIndex}
        aria-label="14-season bar race season"
        aria-valuetext={seasonLabel(frame.season)}
        onChange={(event) => {
          setPlaying(false);
          setFrameIndex(Number(event.target.value));
        }}
      />
      <div className="race-scrubber-ends" aria-hidden="true">
        <span>{seasonLabel(race.seasons[0] ?? 2012)}</span>
        <span>{seasonLabel(race.seasons.at(-1) ?? 2025)}</span>
      </div>
      <details
        className="race-table-details"
        open={showTable}
        onToggle={(event) => setShowTable(event.currentTarget.open)}
      >
        <summary>{showTable ? 'Hide' : 'Show'} complete table alternative</summary>
        <div className="audit-table-scroll">
          <table>
            <caption>
              Cumulative known recorded spend and fee coverage through{' '}
              {seasonLabel(frame.season)}
            </caption>
            <thead>
              <tr>
                <th scope="col">Club</th>
                <th scope="col">Known recorded spend</th>
                <th scope="col">Unknown-fee records</th>
                <th scope="col">Movement records</th>
                <th scope="col">Unknown share</th>
              </tr>
            </thead>
            <tbody>
              {frame.clubs.map((club) => (
                <tr key={club.club_id}>
                  <th scope="row">
                    <ClubBadge
                      clubId={club.club_id}
                      name={club.club_name}
                      size={16}
                      nameAdjacent
                    />{' '}
                    {club.club_name}
                  </th>
                  <td className="audit-tabular">{money(club.spend, 2)}</td>
                  <td className="audit-tabular">{integer(club.unknown)}</td>
                  <td className="audit-tabular">{integer(club.movements)}</td>
                  <td className="audit-tabular">
                    {club.unknownShare == null
                      ? 'N/A'
                      : `${(club.unknownShare * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="audit-motion-caveat">
        Fee state remains separate: zero-fee records are not unknown-fee records. Unknown share
        is unknown-fee movement records divided by all movement records; missing club-seasons
        are not filled as zero-spend seasons.
      </p>
    </section>
  );
}

function StoryFinding({ index, title, caveat, children, onActive }) {
  const ref = useRef(null);
  const active = useInView(ref, { amount: 0.01, margin: '-40% 0px -40% 0px', once: false });
  useEffect(() => {
    if (active) onActive(index);
  }, [active, index, onActive]);
  return (
    <article
      className="audit-story-finding"
      ref={ref}
      data-story-active={active ? 'true' : 'false'}
    >
      <span className="eyebrow">KEY FINDING / {String(index + 1).padStart(2, '0')}</span>
      <h4>{title}</h4>
      {children}
      <p className="audit-motion-caveat">
        <b>Caveat:</b> {caveat}
      </p>
    </article>
  );
}
function FindingsStory({ data }) {
  const [active, setActive] = useState(0);
  const totals = useMemo(() => sumFeeTotals(data.clubSeasons), [data.clubSeasons]);
  const clubs = useMemo(
    () =>
      aggregateClubs(data.clubSeasons)
        .filter((club) => club.spend != null)
        .slice(0, 7),
    [data.clubSeasons],
  );
  const maxSpend = Math.max(...clubs.map((club) => club.spend ?? 0), 1);
  const correlations = data.correlations.filter((item) =>
    Number.isFinite(item.pearson_spend_points),
  );
  const setActiveFinding = useCallback(
    (index) => setActive((current) => (current === index ? current : index)),
    [],
  );
  return (
    <section className="audit-story" aria-labelledby="audit-story-title">
      <div className="audit-motion-section-head">
        <div>
          <span className="eyebrow">SCROLL-DRIVEN FINDINGS</span>
          <h3 id="audit-story-title">Follow the evidence, then the caveat.</h3>
          <p>
            Scroll each finding into view; the associated exact-value series is highlighted
            beside it.
          </p>
        </div>
      </div>
      <div className="audit-story-layout">
        <div className="audit-story-findings">
          <StoryFinding
            index={0}
            title={`${integer(totals.unknown)} of ${integer(totals.movements)} movement records have unknown fees`}
            caveat="Movement records are not verified permanent signings; transfer type is unavailable. Zero-fee and unknown-fee records remain distinct."
            onActive={setActiveFinding}
          >
            <p>
              The fee record also contains {integer(totals.zero)} zero-fee and{' '}
              {integer(totals.positive)} positive-fee records.
            </p>
          </StoryFinding>
          <StoryFinding
            index={1}
            title={
              <>
                <ClubBadge
                  clubId={clubs[0]?.club_id}
                  name={clubs[0]?.club_name}
                  size={16}
                  nameAdjacent
                />{' '}
                {clubs[0]?.club_name ?? 'No club'} leads known recorded spend
              </>
            }
            caveat="Only known recorded fees are summed. Unobserved fees are not treated as zero, and spending is not evidence of waste or value."
            onActive={setActiveFinding}
          >
            <p>{money(clubs[0]?.spend ?? null, 2)} recorded over the observed club-seasons.</p>
          </StoryFinding>
          <StoryFinding
            index={2}
            title="Spend and points are associated in the pooled record"
            caveat="Pearson correlation is descriptive, not causal; fee coverage and club membership vary across seasons."
            onActive={setActiveFinding}
          >
            <p>
              Pooled Pearson correlation: {Number(data.meta.pooled_correlation).toFixed(3)}.
            </p>
          </StoryFinding>
        </div>
        <div className="audit-story-charts">
          <section
            className={'audit-story-chart ' + (active === 0 ? 'active' : '')}
            aria-label="Fee-state record counts"
          >
            <h4>Recorded movement fee states</h4>
            {[
              ['Positive fee', totals.positive],
              ['Zero fee', totals.zero],
              ['Unknown fee', totals.unknown],
            ].map(([label, value]) => (
              <div className="audit-story-bar" key={label}>
                <span>{label}</span>
                <div className="audit-story-track" aria-hidden="true">
                  <i
                    data-story-fill={active === 0 ? 'true' : 'false'}
                    style={{ width: `${(value / Math.max(totals.movements, 1)) * 100}%` }}
                  />
                </div>
                <b className="audit-tabular">{integer(value)}</b>
              </div>
            ))}
            <p>{integer(totals.movements)} candidate movement records in total.</p>
          </section>
          <section
            className={'audit-story-chart ' + (active === 1 ? 'active' : '')}
            aria-label="Top seven clubs by cumulative known recorded spend"
          >
            <h4>Top seven · known recorded spend</h4>
            {clubs.map((club) => (
              <div className="audit-story-bar" key={club.club_id}>
                <span className="audit-story-club">
                  <ClubBadge
                    clubId={club.club_id}
                    name={club.club_name}
                    size={16}
                    nameAdjacent
                  />
                  <span>{club.club_name}</span>
                </span>
                <div className="audit-story-track" aria-hidden="true">
                  <i
                    data-story-fill={active === 1 ? 'true' : 'false'}
                    style={{ width: `${((club.spend ?? 0) / maxSpend) * 100}%` }}
                  />
                </div>
                <b className="audit-tabular">{money(club.spend, 1)}</b>
              </div>
            ))}
            <p>Same cumulative known-fee aggregation used by the static spend chart.</p>
          </section>
          <section
            className={'audit-story-chart ' + (active === 2 ? 'active' : '')}
            aria-label="Seasonal Pearson spend-points correlations"
          >
            <h4>Seasonal spend × points correlations</h4>
            <div className="audit-correlation-grid">
              {correlations.map((item) => (
                <div className="audit-correlation-cell" key={item.season}>
                  <span>{seasonLabel(item.season)}</span>
                  <i
                    data-story-fill={active === 2 ? 'true' : 'false'}
                    style={{
                      transform: `scaleY(${Math.min(1, Math.abs(item.pearson_spend_points))})`,
                    }}
                    title={`Pearson correlation ${item.pearson_spend_points.toFixed(4)}`}
                  />
                  <b className="audit-tabular">{item.pearson_spend_points.toFixed(3)}</b>
                </div>
              ))}
            </div>
            <p>
              Exact stored seasonal coefficients; the pooled value is{' '}
              {Number(data.meta.pooled_correlation).toFixed(6)}.
            </p>
          </section>
        </div>
      </div>
      <details className="race-table-details">
        <summary>Show exact data tables</summary>
        <div className="audit-table-scroll">
          <table>
            <caption>Seasonal spend and points correlation values from the audit data</caption>
            <thead>
              <tr>
                <th scope="col">Season</th>
                <th scope="col">PL clubs</th>
                <th scope="col">Pearson spend × points</th>
              </tr>
            </thead>
            <tbody>
              {correlations.map((item) => (
                <tr key={item.season}>
                  <th scope="row">{seasonLabel(item.season)}</th>
                  <td className="audit-tabular">{integer(item.clubs)}</td>
                  <td className="audit-tabular">{item.pearson_spend_points.toFixed(6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export default function AuditMotion({ data, onClose }) {
  const [view, setView] = useState('race');
  const { effectsMode } = useMotionPreferences();
  return (
    <div
      className="audit-motion"
      data-effects-mode={effectsMode}
      aria-label="Data-driven animation"
    >
      <header className="audit-motion-header">
        <div>
          <span className="eyebrow">DATA SHOWPIECES / SAME STORED VALUES</span>
          <h3>Football transfer records in motion.</h3>
        </div>
        <button
          type="button"
          className="audit-motion-close"
          onClick={onClose}
          aria-label="Close data showpieces"
        >
          <X size={17} />
        </button>
      </header>
      <div className="audit-motion-tabs" role="group" aria-label="Choose data showpiece">
        <button type="button" aria-pressed={view === 'race'} onClick={() => setView('race')}>
          14-season bar race
        </button>
        <button type="button" aria-pressed={view === 'story'} onClick={() => setView('story')}>
          Scroll the findings
        </button>
      </div>
      {view === 'race' ? <BarRace rows={data.clubSeasons} /> : <FindingsStory data={data} />}
    </div>
  );
}
