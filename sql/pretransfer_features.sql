-- feature_dates(record_id, player_id, feature_date) is supplied by the caller.
-- Strict ASOF > excludes valuations dated on the transfer day itself.
CREATE OR REPLACE VIEW dated_priors AS
SELECT d.*, v.date AS previous_value_date, v.market_value_in_eur AS previous_value_eur
FROM feature_dates d ASOF LEFT JOIN player_valuations v
 ON d.player_id = v.player_id AND d.feature_date > v.date;

CREATE OR REPLACE VIEW pretransfer_features AS
SELECT d.record_id,d.player_id,d.feature_date,d.previous_value_date,d.previous_value_eur,
       date_diff('day',d.previous_value_date,d.feature_date) AS days_since_previous_value,
       date_diff('day',p.date_of_birth,d.feature_date)/365.2425 AS age_years,
       count(a.appearance_id) AS appearances_365d,
       sum(a.minutes_played) AS minutes_365d,
       sum(a.goals) AS goals_365d,sum(a.assists) AS assists_365d,
       sum(a.yellow_cards) AS yellow_cards_365d,sum(a.red_cards) AS red_cards_365d,
       max(a.date) AS last_appearance_date,
       date_diff('day',max(a.date),d.feature_date) AS days_since_last_appearance,
       sum(a.goals)*90.0/nullif(sum(a.minutes_played),0) AS goals_per90_365d,
       sum(a.assists)*90.0/nullif(sum(a.minutes_played),0) AS assists_per90_365d
FROM dated_priors d LEFT JOIN players p USING(player_id)
LEFT JOIN appearances a ON a.player_id=d.player_id AND a.date < d.feature_date
 AND a.date >= d.feature_date - INTERVAL '365 days'
GROUP BY d.record_id,d.player_id,d.feature_date,d.previous_value_date,d.previous_value_eur,p.date_of_birth;
