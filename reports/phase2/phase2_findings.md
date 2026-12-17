# Phase 2 — Football transfer SQL audit

## Definitions before findings
- Spending = sum of observed nonnegative incoming movement fees, nominal EUR. Not net spend or total employment cost.
- Zero-fee movements are included as observed numeric fees but are not assumed permanent free signings.
- Unknown fees remain unknown. No-movement seasons retain a NULL spending total rather than inventing zero.
- Points = 3 for a win, 1 for a draw, computed from match scores. These are on-pitch points, not official deduction-adjusted tables.
- Season alignment uses the source transfer-season label, not a new date-based convention.
- Observed PL match/appearance coverage: 2012-08-18 through 2026-05-24; source cutoff: 2026-09-05.
- Structural season checks: 14 seasons (2012–2025) have 20 clubs and 38 matches per club. This checks counts, not independent source accuracy.

## Finding 1 — Largest recorded incoming spend
| club_name | pl_seasons | known_recorded_spend_eur | unknown_fee_records | fee_observed_fraction |
| --- | --- | --- | --- | --- |
| Chelsea FC | 14.00 | 2,879,550,000.00 | 26.00 | 0.91 |
| Manchester City | 14.00 | 2,364,530,000.00 | 24.00 | 0.90 |
| Manchester United | 14.00 | 2,271,600,000.00 | 32.00 | 0.83 |
| Liverpool FC | 14.00 | 1,717,530,000.00 | 25.00 | 0.86 |
| Arsenal FC | 14.00 | 1,678,930,000.00 | 20.00 | 0.89 |

Totals compare clubs with different numbers of PL seasons and are not a waste ranking.

## Finding 2 — Spending and points
Pooled club-season Pearson correlation: **0.319**. Only structurally complete seasons are included.
| season | clubs | pearson_spend_points |
| --- | --- | --- |
| 2,012.00 | 20.00 | 0.75 |
| 2,013.00 | 20.00 | 0.71 |
| 2,014.00 | 20.00 | 0.59 |
| 2,015.00 | 20.00 | 0.27 |
| 2,016.00 | 20.00 | 0.64 |
| 2,017.00 | 20.00 | 0.87 |
| 2,018.00 | 20.00 | 0.55 |
| 2,019.00 | 20.00 | 0.25 |
| 2,020.00 | 19.00 | 0.60 |
| 2,021.00 | 20.00 | 0.58 |
| 2,022.00 | 20.00 | 0.02 |
| 2,023.00 | 20.00 | 0.59 |
| 2,024.00 | 20.00 | 0.06 |
| 2,025.00 | 20.00 | 0.36 |

Association is not causation. Club strength, prior squads, salaries, coaching, injuries, inflation and reverse causality are not controlled. Missing fees can bias the relationship. Within-season correlations reduce time-trend mixing but do not remove those confounders.

## Finding 3 — Playing-time efficiency, not best/worst player quality
Of 3,551 candidate PL movements, 720 meet the proxy ranking rules. 71 fee-qualified, elapsed-year records have zero observed PL minutes and are sent to review, not ranked.
Eligibility: recorded fee at least EUR 5m, an entire 365-day follow-up within observed PL coverage, only one incoming PL movement for that player on that day, no next recorded movement shortening the 365-day window, and positive observed PL minutes.
Count buying-club PL minutes from transfer date (inclusive) to the earlier of 365 days or the next recorded player movement (exclusive). Other competitions and later seasons are not credited. A departure does not restart the clock or add minutes from another club.
### Most PL minutes per EUR 1m
| player_name | club_name | transfer_date | transfer_fee | pl_minutes | pl_minutes_per_million |
| --- | --- | --- | --- | --- | --- |
| Vladimír Coufal | West Ham | 2020-10-02 00:00:00 | 6,000,000.00 | 3,595.00 | 599.17 |
| Mathew Ryan | Brighton | 2017-07-01 00:00:00 | 6,000,000.00 | 3,420.00 | 570.00 |
| João Moutinho | Wolves | 2018-07-24 00:00:00 | 5,600,000.00 | 3,040.00 | 542.86 |
| Matz Sels | Nott'm Forest | 2024-02-01 00:00:00 | 6,500,000.00 | 3,510.00 | 540.00 |
| Jordan Ayew | Swansea | 2017-01-31 00:00:00 | 5,800,000.00 | 2,812.00 | 484.83 |

### Fewest positive observed PL minutes per EUR 1m (restricted proxy)
| player_name | club_name | transfer_date | transfer_fee | pl_minutes | pl_minutes_per_million |
| --- | --- | --- | --- | --- | --- |
| Enso González | Wolves | 2023-08-31 00:00:00 | 6,000,000.00 | 1.00 | 0.17 |
| Michael Golding | Leicester | 2024-07-07 00:00:00 | 5,900,000.00 | 1.00 | 0.17 |
| Konstantinos Tsimikas | Liverpool | 2020-08-10 00:00:00 | 13,000,000.00 | 6.00 | 0.46 |
| Roméo Lavia | Chelsea | 2023-08-18 00:00:00 | 62,100,000.00 | 32.00 | 0.52 |
| Lloyd Kelly | Bournemouth | 2019-07-01 00:00:00 | 14,800,000.00 | 8.00 | 0.54 |

Zero-minute records are excluded from ranking and exported in zero_minute_review.csv. NULL EUR-per-minute is intentional for zero minutes; do not replace it with zero. This selection excludes genuine non-appearance failures as well as missing data, so the restricted ranking is NOT a worst-signing list.

## What this cannot answer
- These tables do not establish who wasted the most money. Minutes are availability/utilisation, not quality or financial return.
- Goalkeepers, defenders and attackers are not comparable on goals/assists alone; those counts are descriptive, not the ranking metric.
- Latest listed position is descriptive only, not guaranteed historical position.
- Loans, loan returns, permanent moves and fees cannot be fully separated; even positive fees can be loan fees.
- Data starts mid-history and ends before all nominal follow-up periods. Window eligibility mitigates boundary censoring but cannot prove completeness of every appearance.
- Next-movement truncation is conservative: a bookkeeping movement or overlapping registration can shorten the window.
- Same-day PL duplicates are excluded from ranking; other same-day registration ambiguity is not fully resolvable.
- A concrete data gap: Nicolas Pépé (player_id 343052) has an Arsenal transfer in August 2019 but no Arsenal appearances in the ensuing 365-day window; later Arsenal appearances exist. Global match coverage does not guarantee complete player histories.
- A better eventual waste metric needs verified transfer types, wages/add-ons, sale proceeds and role-aware outcomes.

## Reproduce
```bash
python src/analyze.py
python -m unittest discover -s tests -v
```
SQL lives in `sql/phase2.sql`; all result tables are exported as CSV beside this report.
