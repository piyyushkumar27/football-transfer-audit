import React, { useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { money, integer } from './analytics';
import ClubBadge from './ClubBadge';
import { PlayerPhoto } from './PlayerPhotos';
import {
  buildPlayerProfile,
  classifyRecordedFee,
  profileDate,
  profileValue,
} from './player-profile';
import { assetUrl } from './asset-url';

function displayMoney(value) {
  return profileValue(value, (number) => money(number, 2));
}
function displayInteger(value) {
  return profileValue(value, integer);
}
function displayAge(value) {
  return profileValue(value, (number) => `${number.toFixed(1)} years`);
}
function feeLabel(state, value) {
  if (state === 'zero') return 'Recorded zero fee';
  if (state === 'positive') return `Positive fee recorded · ${displayMoney(value)}`;
  return 'Unknown fee · not treated as zero';
}
function valuationPairs(row) {
  return [
    ['Earlier valuation estimate', row.previousValueEur],
    ['Model-estimated value', row.estimatedValueEur],
  ];
}
function ValuationChart({ rows }) {
  const values = rows.flatMap((row) => [row.previousValueEur, row.estimatedValueEur]);
  const max = Math.max(1, ...values.filter((value) => Number.isFinite(value)));
  const barWidth = 360;
  const rowHeight = 44;
  const chartHeight = 34 + rows.length * rowHeight;
  return (
    <div className="profile-valuation-chart" data-valuation-row-count={rows.length}>
      <svg
        viewBox={`0 0 560 ${chartHeight}`}
        role="img"
        aria-label="Earlier valuation estimates and model-estimated values. Exact values are listed in the table below."
        preserveAspectRatio="xMinYMin meet"
      >
        <g className="profile-chart-legend" aria-hidden="true">
          <rect x="170" y="8" width="10" height="8" rx="2" />
          <text x="185" y="16">
            Earlier estimate
          </text>
          <rect x="310" y="8" width="10" height="8" rx="2" />
          <text x="325" y="16">
            Model estimate
          </text>
        </g>
        {rows.map((row, index) => {
          const y = 36 + index * rowHeight;
          return (
            <g key={row.id}>
              <text className="profile-chart-date" x="0" y={y + 11}>
                {profileDate(row.referenceDate)}
              </text>
              {valuationPairs(row).map(([label, value], pairIndex) => {
                const barY = y + pairIndex * 14;
                const width = Number.isFinite(value) ? (value / max) * barWidth : 0;
                return (
                  <rect
                    key={label}
                    className={
                      pairIndex === 0 ? 'profile-chart-prior' : 'profile-chart-estimate'
                    }
                    x="170"
                    y={barY}
                    width={Math.max(0, width)}
                    height="8"
                    rx="3"
                    aria-label={`${label}: ${displayMoney(value)}`}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <p className="small-muted">
        Bar lengths share one scale across the values above. Exact values and dates are in the
        table; estimates are not transfer fees or asking prices.
      </p>
    </div>
  );
}
function FocusTrap({ children, onClose, dialogRef, playerId }) {
  return (
    <div
      className="player-profile-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="player-profile-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-profile-title"
        data-player-id={playerId ?? ''}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
          } else if (event.key === 'Tab') {
            const focusable = Array.from(
              dialogRef.current?.querySelectorAll(
                'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
              ) ?? [],
            ).filter((element) => element.getAttribute('aria-hidden') !== 'true');
            if (!focusable.length) {
              event.preventDefault();
              return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
      >
        {children}
      </section>
    </div>
  );
}
export default function PlayerProfile({
  playerId,
  data,
  supplementalTwin,
  onClose,
  returnFocusRef,
}) {
  const dialogRef = useRef(null);
  const profile = useMemo(
    () => buildPlayerProfile(data, playerId, supplementalTwin),
    [data, playerId, supplementalTwin],
  );
  const firstTransfer = profile?.transfers[0];
  const reference = firstTransfer ?? profile?.january ?? profile?.twin ?? null;
  const age = reference?.age_years;
  const performanceKeys = [
    'appearances_365d',
    'minutes_365d',
    'goals_365d',
    'assists_365d',
    'yellow_cards_365d',
    'red_cards_365d',
  ];
  const performanceRecorded = performanceKeys.filter(
    (key) => typeof reference?.[key] === 'number' && Number.isFinite(reference[key]),
  ).length;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const returnTarget = returnFocusRef?.current;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('button')?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      if (returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
      if (returnFocusRef) returnFocusRef.current = null;
    };
  }, [returnFocusRef]);

  if (!profile) {
    return (
      <FocusTrap onClose={onClose} dialogRef={dialogRef} playerId={playerId}>
        <button type="button" className="player-profile-close" onClick={onClose}>
          Close profile
        </button>
        <h2 id="player-profile-title">Player profile</h2>
        <p>Not recorded in the available profile datasets.</p>
      </FocusTrap>
    );
  }

  return (
    <FocusTrap onClose={onClose} dialogRef={dialogRef} playerId={playerId}>
      <div className="player-profile-header">
        <div className="player-profile-identity">
          <PlayerPhoto
            id={Number(profile.playerId)}
            name={profile.name}
            className="profile-portrait"
            strictId
          />
          <div>
            <span className="eyebrow">DATASET PROFILE · ID {profile.playerId}</span>
            <h2 id="player-profile-title">{profile.name}</h2>
            <p>Only fields available in the committed audit exports are shown.</p>
          </div>
        </div>
        <button
          type="button"
          className="player-profile-close"
          aria-label={`Close ${profile.name} profile`}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="player-profile-scroll">
        <section aria-labelledby="profile-snapshot-title">
          <div className="profile-section-heading">
            <span className="eyebrow">OBSERVED PLAYER CONTEXT</span>
            <h3 id="profile-snapshot-title">
              A dated snapshot, not a current scouting report.
            </h3>
          </div>
          <dl className="profile-facts">
            <div>
              <dt>Age at reference date</dt>
              <dd>{displayAge(age)}</dd>
            </div>
            <div>
              <dt>Appearances in earlier 365 days</dt>
              <dd>{displayInteger(reference?.appearances_365d)}</dd>
            </div>
            <div>
              <dt>Minutes in earlier 365 days</dt>
              <dd>{displayInteger(reference?.minutes_365d)}</dd>
            </div>
            <div>
              <dt>Goals in earlier 365 days</dt>
              <dd>{displayInteger(reference?.goals_365d)}</dd>
            </div>
            <div>
              <dt>Assists in earlier 365 days</dt>
              <dd>{displayInteger(reference?.assists_365d)}</dd>
            </div>
            <div>
              <dt>Yellow cards in earlier 365 days</dt>
              <dd>{displayInteger(reference?.yellow_cards_365d)}</dd>
            </div>
            <div>
              <dt>Red cards in earlier 365 days</dt>
              <dd>{displayInteger(reference?.red_cards_365d)}</dd>
            </div>
            <div>
              <dt>Latest appearance date in record</dt>
              <dd>{profileDate(reference?.last_appearance_date)}</dd>
            </div>
            <div>
              <dt>Last observed club at 1 Jan 2025</dt>
              <dd className="profile-club-value">
                {profile.january?.last_observed_club_id != null && (
                  <ClubBadge
                    clubId={profile.january.last_observed_club_id}
                    name={profile.january.last_observed_club}
                    size={16}
                    nameAdjacent
                  />
                )}
                {profile.january?.last_observed_club ?? 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt>Current club</dt>
              <dd>Not recorded</dd>
            </div>
          </dl>
          <p className="profile-context-note">
            Performance coverage: {performanceRecorded} of {performanceKeys.length} listed
            365-day fields recorded for this reference row. Performance fields refer to its
            preceding window, not current form or a complete career record.
          </p>
        </section>

        {profile.twin && (
          <section aria-labelledby="profile-twin-title">
            <div className="profile-section-heading">
              <span className="eyebrow">TWIN-FINDER SNAPSHOT</span>
              <h3 id="profile-twin-title">Limited per-90 statistics</h3>
              <p>
                Snapshot dated {profileDate(profile.twin.as_of)}. These four measures support
                the statistical-neighbour tool; they are not a complete playing-style profile
                or a probability of being a match.
              </p>
            </div>
            <dl className="profile-facts profile-twin-facts">
              <div>
                <dt>Goals per 90</dt>
                <dd>{profileValue(profile.twin.goals_per90, (value) => value.toFixed(3))}</dd>
              </div>
              <div>
                <dt>Assists per 90</dt>
                <dd>
                  {profileValue(profile.twin.assists_per90, (value) => value.toFixed(3))}
                </dd>
              </div>
              <div>
                <dt>Yellow cards per 90</dt>
                <dd>
                  {profileValue(profile.twin.yellow_cards_per90, (value) => value.toFixed(3))}
                </dd>
              </div>
              <div>
                <dt>Red cards per 90</dt>
                <dd>
                  {profileValue(profile.twin.red_cards_per90, (value) => value.toFixed(3))}
                </dd>
              </div>
            </dl>
          </section>
        )}
        <section aria-labelledby="profile-valuations-title">
          <div className="profile-section-heading">
            <span className="eyebrow">VALUATIONS ARE ESTIMATES</span>
            <h3 id="profile-valuations-title">Earlier value and model estimate</h3>
            <p>
              Each plotted pair uses the same pipeline fields as the exact-value table below.
              Model-estimated values are not fees, asking prices or independent evidence of
              ability.
            </p>
          </div>
          {profile.valuationRows.length ? (
            <>
              <ValuationChart rows={profile.valuationRows} />
              <div className="profile-table-wrap">
                <table className="profile-valuations-table">
                  <caption>Estimated values and model gaps in the available snapshots</caption>
                  <thead>
                    <tr>
                      <th scope="col">Source / reference date</th>
                      <th scope="col">Earlier estimate</th>
                      <th scope="col">Model estimate</th>
                      <th scope="col">Model uplift or gap score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.valuationRows.map((row) => (
                      <tr key={row.id}>
                        <th scope="row">
                          {row.source}
                          <small>{profileDate(row.referenceDate)}</small>
                        </th>
                        <td>
                          {displayMoney(row.previousValueEur)}
                          <small>dated {profileDate(row.previousValueDate)}</small>
                        </td>
                        <td>{displayMoney(row.estimatedValueEur)}</td>
                        <td>
                          {row.modelUpliftEur != null
                            ? `${row.modelUpliftEur >= 0 ? '+' : ''}${displayMoney(row.modelUpliftEur)}`
                            : row.valueGapScore != null
                              ? `${row.valueGapScore > 0 ? '+' : ''}${row.valueGapScore.toFixed(1)} · model-based score`
                              : 'Not scored'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p>Not recorded in the available valuation exports.</p>
          )}
        </section>

        <section aria-labelledby="profile-transfer-title">
          <div className="profile-section-heading">
            <span className="eyebrow">TRANSFER RECORD COVERAGE</span>
            <h3 id="profile-transfer-title">Calendar 2025 audit slice</h3>
            <p>
              {profile.transfers.length} candidate movement record(s) matched by player ID in
              this export. These rows are not a complete career history, and transfer type is
              not dependable enough to distinguish loans from permanent moves.
            </p>
          </div>
          <div
            className="profile-fee-summary"
            aria-label="Recorded fee states in this audit slice"
          >
            <span>{profile.feeCounts.positive} positive-fee records</span>
            <span>{profile.feeCounts.zero} zero-fee records</span>
            <span>{profile.feeCounts.unknown} unknown-fee records</span>
          </div>
          {profile.transfers.length ? (
            <div className="profile-table-wrap">
              <table>
                <caption>Available calendar 2025 candidate movement records</caption>
                <thead>
                  <tr>
                    <th scope="col">Reference date</th>
                    <th scope="col">Recorded route</th>
                    <th scope="col">Fee state</th>
                    <th scope="col">Transfer type</th>
                    <th scope="col">Value-gap score</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.transfers.map((row) => (
                    <tr key={row.record_id}>
                      <td>{profileDate(row.feature_date)}</td>
                      <td>
                        <span className="profile-route">
                          <ClubBadge
                            clubId={row.from_club_id}
                            name={row.from_club_name}
                            size={16}
                            nameAdjacent
                          />
                          {row.from_club_name ?? 'Not recorded'}
                          <span aria-hidden="true">→</span>
                          <ClubBadge
                            clubId={row.to_club_id}
                            name={row.to_club_name}
                            size={16}
                            nameAdjacent
                          />
                          {row.to_club_name ?? 'Not recorded'}
                        </span>
                      </td>
                      <td>
                        {feeLabel(classifyRecordedFee(row.transfer_fee), row.transfer_fee)}
                      </td>
                      <td>
                        {row.transfer_type_status === 'unknown'
                          ? 'Unknown · not classified'
                          : (row.transfer_type_status ?? 'Not recorded')}
                      </td>
                      <td>
                        {row.value_gap_score == null
                          ? 'Not scored'
                          : `${row.value_gap_score > 0 ? '+' : ''}${row.value_gap_score.toFixed(1)} · model-based`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No calendar 2025 transfer records are matched to this player ID.</p>
          )}
          <p className="profile-context-note">
            Fee state is kept separate: zero is a recorded amount; unknown is missing. The
            model-based value gap is a descriptive comparison, not market value, causation,
            realised performance, or evidence of transfer success or failure. A transfer fee is
            not necessarily a pre-transfer quote.
          </p>
        </section>

        <section
          className="profile-rights-note"
          aria-label="Portrait and data coverage caveats"
        >
          <strong>Portrait and coverage note.</strong> Any portrait shown is a sourced
          illustrative image, not historical match evidence; the initials fallback is used when
          no enabled source image loads. See{' '}
          <a href={assetUrl('/data/media-catalog.json')} target="_blank" rel="noreferrer">
            image credits and licences
          </a>
          . Missing fields read “Not recorded”; this export does not provide a complete club,
          contract, availability, injury, wage or transfer-type history.
        </section>
      </div>
    </FocusTrap>
  );
}
