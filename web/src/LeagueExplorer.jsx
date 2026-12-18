import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Search, ShieldAlert } from 'lucide-react';
import './league-explorer.css';
import { assetUrl } from './asset-url';

function initials(name) {
  return (
    name
      .replace(
        /\b(FC|CF|AFC|UD|CD|SD|RCD|CA|Real|Club|de|del|La|Los|City|United|Athletic)\b/gi,
        '',
      )
      .trim()
      .split(/[\s-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || name.slice(0, 2).toUpperCase()
  );
}

function ClubMark({ clubId, name, media }) {
  const source = media?.clubs?.[clubId]?.src;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [source]);
  return source && !failed ? (
    <img
      className="league-club-mark"
      src={assetUrl(source)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="league-club-mark league-club-mark-fallback" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

function PlayerPhoto({ player, media }) {
  const portrait = media?.players?.[player.player_id];
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [portrait?.src]);
  return portrait?.src && !failed ? (
    <img
      className="league-player-photo"
      src={assetUrl(portrait.src)}
      alt={`${player.name} portrait`}
      loading="lazy"
      title={portrait.credit || portrait.source || 'Player portrait'}
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="league-player-photo league-player-photo-fallback" aria-hidden="true">
      {initials(player.name)}
    </span>
  );
}

function PlayerCard({ player, media }) {
  const credits = media?.players?.[player.player_id];
  return (
    <article className="league-player-card">
      <PlayerPhoto player={player} media={media} />
      <div className="league-player-info">
        <h4>{player.name}</h4>
        <p>
          {player.recorded_appearances} recorded appearances · {player.minutes_played} minutes
        </p>
        <p>
          {player.goals} goals · {player.assists} assists
        </p>
        {credits?.source_page && (
          <a
            className="league-photo-credit"
            href={credits.source_page}
            target="_blank"
            rel="noreferrer"
          >
            Photo credit &amp; licence <ArrowUpRight size={12} />
          </a>
        )}
      </div>
    </article>
  );
}

export default function LeagueExplorer() {
  const [payload, setPayload] = useState(null);
  const [media, setMedia] = useState(null);
  const [error, setError] = useState('');
  const [leagueId, setLeagueId] = useState('laliga');
  const [seasonYear, setSeasonYear] = useState(2025);
  const [clubId, setClubId] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([
      fetch(assetUrl('/data/leagues.json')).then((response) => {
        if (!response.ok) throw new Error('League data could not be loaded.');
        return response.json();
      }),
      fetch(assetUrl('/data/media-catalog.json')).then((response) =>
        response.ok ? response.json() : { clubs: {}, players: {} },
      ),
    ])
      .then(([leagueData, mediaData]) => {
        setPayload(leagueData);
        setMedia(mediaData);
      })
      .catch((reason) => setError(reason.message));
  }, []);

  const league = payload?.leagues.find((item) => item.id === leagueId);
  const seasons = league?.seasons ?? [];
  const selectedSeason = seasons.find((item) => item.season === Number(seasonYear));
  const clubs = selectedSeason?.clubs ?? [];
  const activeClub = clubs.find((item) => item.club_id === Number(clubId));
  const filteredPlayers = useMemo(() => {
    if (!activeClub) return [];
    const query = search.trim().toLocaleLowerCase();
    return activeClub.players.filter((player) =>
      player.name.toLocaleLowerCase().includes(query),
    );
  }, [activeClub, search]);
  const allLeaguePlayerIds = new Set(
    seasons.flatMap((season) =>
      season.clubs.flatMap((club) => club.players.map((player) => String(player.player_id))),
    ),
  );
  const playerCount = allLeaguePlayerIds.size;
  const photoCount = [...allLeaguePlayerIds].filter(
    (playerId) => media?.players?.[playerId]?.src,
  ).length;

  function changeLeague(next) {
    setLeagueId(next);
    setClubId('all');
    setSearch('');
    const nextLeague = payload?.leagues.find((item) => item.id === next);
    setSeasonYear(nextLeague?.seasons.at(-1)?.season ?? 2025);
  }

  if (error) {
    return (
      <section className="league-explorer league-error" aria-labelledby="league-title">
        <h1 id="league-title">League explorer</h1>
        <p role="alert">{error}</p>
      </section>
    );
  }
  if (!payload || !league) {
    return (
      <section className="league-explorer" aria-labelledby="league-title">
        <h1 id="league-title">League explorer</h1>
        <p role="status">Loading historical teams and player records…</p>
      </section>
    );
  }

  return (
    <section className="league-explorer" aria-labelledby="league-title">
      <div className="league-explorer-head">
        <div>
          <span className="eyebrow">14 SEASONS / APPEARANCE-BACKED PLAYER LISTS</span>
          <h1 id="league-title">Teams and players, season by season.</h1>
          <p>
            Browse every club observed in the selected competition season and the players with
            recorded match appearances for that club.
          </p>
        </div>
        <div className="league-selectors">
          <label>
            <span>League</span>
            <select
              aria-label="League"
              value={leagueId}
              onChange={(event) => changeLeague(event.target.value)}
            >
              {payload.leagues.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Season</span>
            <select
              aria-label="Season"
              value={seasonYear}
              onChange={(event) => {
                setSeasonYear(Number(event.target.value));
                setClubId('all');
                setSearch('');
              }}
            >
              {seasons.map((item) => (
                <option key={item.season} value={item.season}>
                  {item.season}/{String(item.season + 1).slice(-2)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="league-explorer-stats" aria-live="polite">
        <div>
          <strong>{clubs.length}</strong>
          <span>clubs in this season</span>
        </div>
        <div>
          <strong>{playerCount.toLocaleString('en-GB')}</strong>
          <span>distinct players in this league’s 14-season record</span>
        </div>
        <div>
          <strong>
            {clubs.reduce((sum, club) => sum + club.player_count, 0).toLocaleString('en-GB')}
          </strong>
          <span>player-club season records shown</span>
        </div>
      </div>

      <aside className="league-data-caveat">
        <ShieldAlert size={18} aria-hidden="true" />
        <p>
          <b>Coverage caveat:</b> the source does not contain official registration lists.
          “Players” here means players with at least one recorded league-match appearance; an
          absent name is not proof that a player was not in a squad. Stats reflect
          source-recorded appearances only.
        </p>
      </aside>

      <div className="league-club-layout">
        <aside
          className="league-club-panel"
          aria-label={`${league.label} clubs in ${seasonYear}`}
        >
          <div className="league-panel-head">
            <h2>{league.label} clubs</h2>
            <button
              type="button"
              className={clubId === 'all' ? 'selected' : ''}
              aria-pressed={clubId === 'all'}
              onClick={() => setClubId('all')}
            >
              All clubs
            </button>
          </div>
          <ul className="league-club-list">
            {clubs.map((club) => (
              <li key={club.club_id}>
                <button
                  type="button"
                  className={Number(clubId) === club.club_id ? 'selected' : ''}
                  aria-pressed={Number(clubId) === club.club_id}
                  onClick={() => {
                    setClubId(club.club_id);
                    setSearch('');
                  }}
                >
                  <ClubMark clubId={club.club_id} name={club.name} media={media} />
                  <span>{club.name}</span>
                  <small>{club.player_count}</small>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="league-roster-panel">
          {activeClub ? (
            <>
              <div className="league-roster-head">
                <div className="league-roster-title">
                  <ClubMark clubId={activeClub.club_id} name={activeClub.name} media={media} />
                  <div>
                    <span className="eyebrow">
                      {seasonYear}/{String(seasonYear + 1).slice(-2)}
                    </span>
                    <h2>{activeClub.name}</h2>
                    <p>{activeClub.player_count} players with recorded appearances</p>
                  </div>
                </div>
                <label className="league-player-search">
                  <Search size={15} aria-hidden="true" />
                  <span className="sr-only">Search players in this club-season</span>
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Find a player"
                    aria-label="Search players in this club-season"
                  />
                </label>
              </div>
              <div className="league-player-grid">
                {filteredPlayers.map((player) => (
                  <PlayerCard key={player.player_id} player={player} media={media} />
                ))}
                {!filteredPlayers.length && (
                  <p>No players match that search in this season’s records.</p>
                )}
              </div>
            </>
          ) : (
            <div className="league-roster-empty">
              <span className="eyebrow">SELECT A CLUB</span>
              <h2>
                {league.label}, {seasonYear}/{String(seasonYear + 1).slice(-2)}
              </h2>
              <p>Select a club to browse its appearance-backed player list for this season.</p>
              <div className="league-featured-clubs">
                {clubs.slice(0, 4).map((club) => (
                  <button
                    key={club.club_id}
                    type="button"
                    onClick={() => setClubId(club.club_id)}
                  >
                    <ClubMark clubId={club.club_id} name={club.name} media={media} />
                    {club.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <details className="league-source-details">
        <summary>Data source, image credits and coverage</summary>
        <p>
          {payload.meta.source}. Source updated {payload.meta.source_updated}.
        </p>
        <p>{payload.meta.scope_note}</p>
        <p>
          Photo coverage for this league: {photoCount.toLocaleString('en-GB')} of{' '}
          {playerCount.toLocaleString('en-GB')} distinct players have a verified local
          portrait. Unmatched players use initials rather than an unverified or fabricated
          image.
        </p>
        <p>
          Club crests come from the{' '}
          <a
            href="https://github.com/JoseArroyave/football-logos"
            target="_blank"
            rel="noreferrer"
          >
            JoseArroyave football-logos repository
          </a>
          , which states the assets are free for personal and commercial projects. Club marks
          remain trademarks of their owners; they are shown only to identify clubs, not to
          imply endorsement.
        </p>
        <p>
          Portraits link to their Wikimedia Commons file pages with author and licence details.
          Existing portfolio portrait assets remain available where already used. When no
          verified photo is available, the roster uses a neutral initials badge rather than
          guessing or fabricating a face.
        </p>
      </details>
    </section>
  );
}
