-- LAG runs over full valuation history BEFORE selecting the modelling period.
CREATE OR REPLACE VIEW valuation_history AS
SELECT player_id, date AS valuation_date, market_value_in_eur AS target_value_eur,
       lag(market_value_in_eur) OVER (PARTITION BY player_id ORDER BY date) AS previous_value_eur,
       lag(date) OVER (PARTITION BY player_id ORDER BY date) AS previous_value_date
FROM player_valuations;

CREATE OR REPLACE VIEW ml_features AS
SELECT v.player_id, v.valuation_date, v.target_value_eur,
       v.previous_value_eur, v.previous_value_date,
       date_diff('day', v.previous_value_date, v.valuation_date) AS days_since_previous_value,
       date_diff('day',p.date_of_birth,v.valuation_date)/365.2425 AS age_years,
       count(a.appearance_id) AS appearances_365d,
       sum(a.minutes_played) AS minutes_365d,
       sum(a.goals) AS goals_365d, sum(a.assists) AS assists_365d,
       sum(a.yellow_cards) AS yellow_cards_365d, sum(a.red_cards) AS red_cards_365d,
       max(a.date) AS last_appearance_date,
       date_diff('day',max(a.date),v.valuation_date) AS days_since_last_appearance,
       sum(a.goals)*90.0/nullif(sum(a.minutes_played),0) AS goals_per90_365d,
       sum(a.assists)*90.0/nullif(sum(a.minutes_played),0) AS assists_per90_365d
FROM valuation_history v
LEFT JOIN players p USING (player_id)
LEFT JOIN appearances a ON a.player_id=v.player_id
 AND a.date < v.valuation_date
 AND a.date >= v.valuation_date - INTERVAL '365 days'
WHERE v.valuation_date >= TIMESTAMP '2013-01-01'
 AND v.valuation_date < TIMESTAMP '2026-01-01'
 AND v.target_value_eur >= 0
GROUP BY v.player_id,v.valuation_date,v.target_value_eur,v.previous_value_eur,
         v.previous_value_date,p.date_of_birth;
