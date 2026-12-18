# Phase 1 — Data quality audit

Source: Kaggle davidcariboo/player-scores, version 679.
Conservative source cutoff: 2026-09-05. Records after this are not treated as completed.

## Tables
| Table | Raw rows | Clean rows | Exact duplicates removed |
|---|---:|---:|---:|
| appearances | 1,894,350 | 1,894,350 | 0 |
| club_games | 177,916 | 177,916 | 0 |
| clubs | 796 | 796 | 0 |
| competitions | 65 | 65 | 0 |
| games | 88,958 | 88,958 | 0 |
| player_valuations | 656,301 | 656,301 | 0 |
| players | 50,149 | 50,149 | 0 |
| transfers | 175,165 | 175,165 | 0 |

## Transfer flags
```json
{
  "fee_status": {
    "zero_unclassified": 96085,
    "unknown": 61526,
    "positive": 17554
  },
  "after_cutoff": 488,
  "invalid_season": 0,
  "pl_candidate_rows": 3551,
  "eligible_pl_rows": 3551,
  "eligible_pl_fee_status": {
    "zero_unclassified": 2000,
    "positive": 1238,
    "unknown": 313
  },
  "classification_limitation": "Loan and free-transfer status unknown: source has no type field."
}
```

## Unmatched reference rows
```json
{
  "transfers.player_id -> players.player_id": 0,
  "transfers.from_club_id -> clubs.club_id": 109676,
  "transfers.to_club_id -> clubs.club_id": 92746,
  "appearances.game_id -> games.game_id": 0,
  "appearances.player_id -> players.player_id": 2,
  "player_valuations.player_id -> players.player_id": 0
}
```

Missing club references are retained: the club dimension is not an exhaustive global directory.

## Premier League coverage
| Season starting | Games | Clubs |
|---|---:|---:|
| 2012 | 380 | 20 |
| 2013 | 380 | 20 |
| 2014 | 380 | 20 |
| 2015 | 380 | 20 |
| 2016 | 380 | 20 |
| 2017 | 380 | 20 |
| 2018 | 380 | 20 |
| 2019 | 380 | 20 |
| 2020 | 380 | 20 |
| 2021 | 380 | 20 |
| 2022 | 380 | 20 |
| 2023 | 380 | 20 |
| 2024 | 380 | 20 |
| 2025 | 380 | 20 |

## Interpretation and limitations
- Numeric zero is not proof of a permanent free transfer. Loan status remains nullable/unknown.
- No wages, signing bonuses, agent fees, add-ons or reliable permanent/loan labels are supplied.
- Fees are nominal source amounts; no currency conversion or inflation adjustment has been applied.
- Exact duplicate rows only are removed. No undocumented transfer business key is assumed.
- Historical PL membership is derived from games, not current club league labels.
- Transfer season labels are preserved. June/July registration conventions can differ from match seasons.
- Future-dated records and incomplete seasons must not be treated as completed outcomes.
- Per-90 features can use goals, assists and cards; this is not a comprehensive style dataset.
- Current club, current value, highest value and latest player descriptors are not historical features.
- The valuation in a transfer row has no independent observation timestamp; do not assume it is pre-transfer.
- No claim about the worst club or signing is made in this phase.
