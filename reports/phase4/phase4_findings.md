# Phase 4 — Pre-transfer player information and limited-stat twins

## What the score means
**This is a model-value gap, not a verified steal/scam or a measure of actual waste.** A playful dashboard label must not imply fraud.
Player features precede the transfer day. The recorded agreed fee is used only as the comparison cost, never as a model input. This source does not establish when that fee was public or agreed; a strictly pre-transfer decision tool needs a contemporaneously documented asking price or user-entered offer.

## Time and feature rules
- Only calendar-2025 PL movements are audited. The saved model trained through 2023 and was selected on 2024, so it must not retrospectively score earlier moves.
- Latest valuation strictly before transfer date; no same-day valuation. Appearance window is [date minus 365 days, date).
- No transfer-row valuation, fee, subsequent performance, current club, highest value or latest position is a model feature.
- Phase 3 model is frozen; no retraining, retuning, or changing thresholds to improve examples.
- Scoring requires a positive fee, a valuation no older than 365 days, valid age, and at least 450 observed minutes. These are coverage heuristics, not proof of completeness.
- Loans/returns remain unclassified. A positive fee does not guarantee a permanent transfer.

## Formula
`100 × (predicted market value − recorded fee) / max(predicted market value, recorded fee)`
Bounded −100 to +100. Positive means below model value; negative means above. Zero-fee and unknown-fee movements are not scored. ±20 label cutoffs are arbitrary communication rules, not trained probabilities.

## Coverage
```json
{
  "zero_fee_unclassified": 200,
  "eligible_value_gap": 116,
  "unknown_fee": 34,
  "insufficient_observed_minutes": 34
}
```
Statuses use one primary exclusion reason (fee issues take precedence); multiple issues may coexist in the exported features.

## Largest positive value gaps
| player_name | to_club_name | feature_date | transfer_fee | predicted_value_eur | value_gap_score |
| --- | --- | --- | --- | --- | --- |
| Marco Bizot | Aston Villa | 2025-07-15 00:00:00 | 500,000.00 | 2,737,403.57 | 81.73 |
| Bertrand Traoré | Sunderland | 2025-09-01 00:00:00 | 2,900,000.00 | 7,842,049.40 | 63.02 |
| Benjamin Lecomte | Fulham | 2025-07-26 00:00:00 | 500,000.00 | 1,224,521.70 | 59.17 |
| Cristhian Mosquera | Arsenal | 2025-07-24 00:00:00 | 15,000,000.00 | 31,722,952.83 | 52.72 |
| Borna Sosa | Crystal Palace | 2025-07-11 00:00:00 | 2,300,000.00 | 3,595,926.97 | 36.04 |

## Largest negative value gaps
| player_name | to_club_name | feature_date | transfer_fee | predicted_value_eur | value_gap_score |
| --- | --- | --- | --- | --- | --- |
| Fer López | Wolves | 2025-07-01 00:00:00 | 23,000,000.00 | 4,529,018.16 | -80.31 |
| Jaydee Canvot | Crystal Palace | 2025-09-01 00:00:00 | 23,000,000.00 | 5,354,317.76 | -76.72 |
| Abdukodir Khusanov | Man City | 2025-01-20 00:00:00 | 40,000,000.00 | 11,544,646.11 | -71.14 |
| Juma Bah | Man City | 2025-01-27 00:00:00 | 6,000,000.00 | 1,797,427.73 | -70.04 |
| Nico González | Man City | 2025-02-03 00:00:00 | 60,000,000.00 | 20,371,507.43 | -66.05 |

These are nominal valuation comparisons, not post-transfer success rankings. Contract expiry, injuries, wages, add-ons, buybacks and strategic context are absent.

## Twin finder
- Snapshot: **2025-01-01**, preceding 365 days, all available competitions; **4,146 players** with at least 900 observed minutes.
- Four per-90 stats: goals, assists, yellow cards and red cards. Each feature is standardized with this dated pool’s mean and population standard deviation, then compared with cosine similarity.
- Cosine compares vector direction, not absolute ability. Similarity is in [−1, 1], not a probability or a percentage match.
- Excludes self; ties break by player ID. Vectors with near-zero norm are excluded.
- The scaler is fitted only to this dated snapshot, not future rows. No position/current-club filter is used because historical position/club labels are not reliably available here.
- This is attacking/disciplinary statistical resemblance, NOT a complete style twin. No passing, pressing, defending, xG, role or league-strength adjustment. Sparse red cards can disproportionately influence cosine direction.
- Do not use this January 2025 snapshot for earlier decisions. It is also too stale to claim current January 2027 signing recommendations.

### Example: Erling Haaland
| player_name | minutes_365d | goals_per90 | assists_per90 | yellow_cards_per90 | red_cards_per90 | cosine_similarity |
| --- | --- | --- | --- | --- | --- | --- |
| Myziane Maolida | 1,115.00 | 0.65 | 0.08 | 0.08 | 0.00 | 0.99768 |
| Ante Budimir | 2,743.00 | 0.66 | 0.03 | 0.10 | 0.00 | 0.99657 |
| Ricky van Wolfswinkel | 2,723.00 | 0.43 | 0.07 | 0.13 | 0.00 | 0.99548 |
| Ezequiel Bullaude | 1,191.00 | 0.53 | 0.08 | 0.08 | 0.00 | 0.99504 |
| Chris Wood | 2,875.00 | 0.59 | 0.03 | 0.06 | 0.00 | 0.99355 |

## Model uncertainty and source limitations
- Phase 3 overall 2025 MAE was EUR 489,436; above-EUR-10m player MAE was EUR 3.64m. Neither is a per-transfer confidence bound.
- The model was evaluated on valuation observations, not on transfer-day observations. Transfer-day distribution shift and score accuracy have not been independently validated.
- Missing appearance records and stale/revised historical data remain possible even when minute thresholds pass. Price gaps can reflect omitted information, not recruitment skill.

## Reproduce
```bash
python src/recruitment.py
python src/recruitment.py --player-id 418560
python -m unittest discover -s tests -v
```
Outputs: transfer_value_gaps.csv, twin_profiles.csv, example_twins.csv, summary.json. Dashboard payload: data/processed/recruitment.json.
