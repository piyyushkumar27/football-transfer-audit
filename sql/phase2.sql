-- Read-only source views are registered by src/analyze.py.
-- Fees are nominal EUR as supplied. Unknown fees never become zero.
CREATE OR REPLACE VIEW pl_matches AS
SELECT g.* FROM games g JOIN competitions c USING (competition_id)
WHERE c.name = 'premier-league' AND c.country_name = 'England'
  AND g.date <= (SELECT cutoff FROM config)
  AND home_club_goals >= 0 AND away_club_goals >= 0;

CREATE OR REPLACE VIEW team_matches AS
SELECT game_id, season, date, home_club_id AS club_id,
       home_club_goals AS goals_for, away_club_goals AS goals_against
FROM pl_matches
UNION ALL
SELECT game_id, season, date, away_club_id,
       away_club_goals, home_club_goals FROM pl_matches;

CREATE OR REPLACE VIEW season_coverage AS
SELECT season, sum(games_played)::INTEGER / 2 AS matches, count(*) AS clubs,
       min(games_played) AS min_club_games, max(games_played) AS max_club_games,
       count(*) = 20 AND min(games_played) = 38 AND max(games_played) = 38 AS structurally_complete
FROM (SELECT season, club_id, count(*) AS games_played FROM team_matches GROUP BY ALL)
GROUP BY season;

CREATE OR REPLACE VIEW league_points AS
SELECT season, club_id, count(*) AS games_played,
       sum(CASE WHEN goals_for > goals_against THEN 3 WHEN goals_for = goals_against THEN 1 ELSE 0 END) AS on_pitch_points,
       sum(goals_for) AS goals_for, sum(goals_against) AS goals_against
FROM team_matches GROUP BY season, club_id;

CREATE OR REPLACE VIEW club_season_spending AS
SELECT m.season, m.club_id, coalesce(c.name, 'Unknown club') AS club_name,
       count(t.record_id) AS movement_records,
       count(t.record_id) FILTER (WHERE t.fee_missing) AS unknown_fee_records,
       count(t.record_id) FILTER (WHERE t.fee_zero) AS zero_fee_records,
       count(t.record_id) FILTER (WHERE t.transfer_fee > 0) AS positive_fee_records,
       count(t.record_id) FILTER (WHERE t.fee_negative) AS invalid_fee_records,
       sum(t.transfer_fee) FILTER (WHERE t.transfer_fee >= 0) AS known_recorded_spend_eur,
       count(t.record_id) FILTER (WHERE t.transfer_fee >= 0)::DOUBLE /
          nullif(count(t.record_id),0) AS fee_observed_fraction
FROM pl_club_seasons m
LEFT JOIN pl_transfers t ON t.season = m.season AND t.to_club_id = m.club_id
LEFT JOIN clubs c ON c.club_id = m.club_id
GROUP BY m.season, m.club_id, c.name;

CREATE OR REPLACE VIEW club_spending AS
SELECT club_id, club_name, count(*) AS pl_seasons,
       sum(movement_records) AS movement_records,
       sum(positive_fee_records) AS positive_fee_records,
       sum(zero_fee_records) AS zero_fee_records,
       sum(unknown_fee_records) AS unknown_fee_records,
       sum(known_recorded_spend_eur) AS known_recorded_spend_eur,
       (sum(positive_fee_records)+sum(zero_fee_records))::DOUBLE /
          nullif(sum(movement_records),0) AS fee_observed_fraction
FROM club_season_spending GROUP BY club_id, club_name;

CREATE OR REPLACE VIEW spending_vs_points AS
SELECT s.*, p.games_played, p.on_pitch_points, p.goals_for, p.goals_against,
       cov.structurally_complete,
       s.known_recorded_spend_eur/nullif(p.on_pitch_points,0) AS recorded_eur_per_point
FROM club_season_spending s JOIN league_points p USING (season, club_id)
JOIN season_coverage cov USING (season);

CREATE OR REPLACE VIEW spending_points_correlations AS
SELECT season, count(*) AS clubs,
       corr(known_recorded_spend_eur, on_pitch_points) AS pearson_spend_points
FROM spending_vs_points
WHERE structurally_complete AND known_recorded_spend_eur IS NOT NULL
GROUP BY season;

-- Group dates first: multiple source rows on one date are not invented sequential moves.
CREATE OR REPLACE VIEW player_move_dates AS
SELECT player_id, transfer_date,
       lead(transfer_date) OVER (PARTITION BY player_id ORDER BY transfer_date) AS next_move_date
FROM (SELECT DISTINCT player_id, transfer_date FROM transfers WHERE transfer_date IS NOT NULL);

CREATE OR REPLACE VIEW signing_windows AS
SELECT t.*, p.position AS latest_listed_position,
       d.next_move_date,
       t.transfer_date + INTERVAL '365 days' AS nominal_window_end,
       least(t.transfer_date + INTERVAL '365 days',
             coalesce(d.next_move_date, t.transfer_date + INTERVAL '365 days')) AS observation_end,
       t.transfer_date >= (SELECT coverage_start FROM config) AND
       t.transfer_date + INTERVAL '365 days' <= (SELECT outcome_cutoff FROM config) AS full_year_elapsed,
       count(*) OVER (PARTITION BY t.player_id, t.transfer_date) AS same_day_pl_movements
FROM pl_transfers t JOIN player_move_dates d USING (player_id, transfer_date)
LEFT JOIN players p USING (player_id);

-- Outcome proxy: first 365 days, PL appearances at buying club only,
-- truncated at the player's next recorded movement. Date boundaries are explicit.
CREATE OR REPLACE VIEW signing_outcomes AS
SELECT w.record_id, w.player_id, w.player_name, w.to_club_id AS club_id,
       w.to_club_name AS club_name, w.transfer_date, w.season,
       w.latest_listed_position, w.transfer_fee, w.full_year_elapsed,
       w.observation_end, w.same_day_pl_movements,
       count(a.appearance_id) AS pl_appearances,
       coalesce(sum(a.minutes_played),0) AS pl_minutes,
       coalesce(sum(a.goals),0) AS pl_goals,
       coalesce(sum(a.assists),0) AS pl_assists,
       w.transfer_fee/nullif(sum(a.minutes_played),0) AS eur_per_pl_minute,
       coalesce(sum(a.minutes_played),0)/nullif(w.transfer_fee/1000000,0) AS pl_minutes_per_million,
       w.transfer_fee >= 5000000 AND w.full_year_elapsed AND w.same_day_pl_movements = 1
       AND w.observation_end = w.nominal_window_end
       AND coalesce(sum(a.minutes_played),0) > 0 AS proxy_rank_eligible
FROM signing_windows w
LEFT JOIN appearances a ON a.player_id = w.player_id
 AND a.player_club_id = w.to_club_id
 AND a.competition_id = (SELECT competition_id FROM competitions WHERE name='premier-league' AND country_name='England')
 AND a.date >= w.transfer_date AND a.date < w.observation_end
 AND a.date <= (SELECT cutoff FROM config)
GROUP BY w.record_id, w.player_id, w.player_name, w.to_club_id,
         w.to_club_name, w.transfer_date, w.season, w.latest_listed_position,
         w.transfer_fee, w.full_year_elapsed, w.observation_end, w.nominal_window_end, w.same_day_pl_movements;

-- Higher minutes per EUR 1m means better playing-time efficiency, NOT higher player quality.
CREATE OR REPLACE VIEW signing_efficiency_ranking AS
SELECT *,
       dense_rank() OVER (ORDER BY pl_minutes_per_million DESC) AS most_minutes_per_fee_rank,
       dense_rank() OVER (ORDER BY pl_minutes_per_million ASC) AS fewest_minutes_per_fee_rank
FROM signing_outcomes WHERE proxy_rank_eligible;


-- No rank assigned: zero observed minutes can mean missing data, loans or non-selection.
CREATE OR REPLACE VIEW zero_minute_review AS
SELECT * FROM signing_outcomes
WHERE transfer_fee >= 5000000 AND full_year_elapsed AND pl_minutes = 0;
