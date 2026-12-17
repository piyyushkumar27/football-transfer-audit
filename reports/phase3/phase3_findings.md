# Phase 3 — Leakage-controlled player-value model

## Task and scope
Predict an estimated Transfermarkt market value at a valuation date using only earlier records. This is a rolling **nowcast**, not a forecast of a future sale price. Model covers all available leagues, not only Premier League players.

## Chronological split
| Split | Dates | Valuation rows | Players |
|---|---|---:|---:|
| train | 2013-01-01 to 2023-12-31 | 458,884 | 38,111 |
| validation | 2024-01-01 to 2024-12-30 | 45,376 | 19,628 |
| test | 2025-01-01 to 2025-12-31 | 45,482 | 18,951 |

## Leakage controls
- Earlier valuation obtained with LAG over the full player history; same-date targets never enter features.
- Appearances use the interval [valuation date minus 365 days, valuation date), across all competitions.
- No current club, highest/current market value, latest position, transfer-row valuation or transfer fee is used.
- Only date of birth is taken from the latest player table; implausible ages outside 14–50 are treated as missing.
- Imputation and scaling fit on training rows only. Validation selects four declared GB settings and the model family. Test does not select settings.
- Same player can appear across splits: this evaluates updating values for a mix of known and new players, not a cold-start player holdout.
- 87.2% of test rows have a player seen during training.
- Earlier 2025 valuations/appearances are allowed as features for later 2025 dates. The model stays frozen; this is not an all-at-once forecast from January 1.

## Models
- Linear regression: median imputation, missing-value indicators, scaling, log1p target and inverse transform. Predictions clipped at zero.
- Histogram gradient boosting: absolute-error loss on EUR target, 180 iterations, learning rate 0.08, leaf counts 15/31 and L2 1/10, seed 42. No random early-stopping split.
- Baselines: training median and last observed valuation (training median for first observations).
- GB settings selected on validation: `gradient_boosting_leaves31_l21`. Overall model selected on validation: `gradient_boosting_leaves31_l21`.

## Held-out 2025 results
MAE is the mean absolute error: average |estimated EUR − observed EUR|. Lower is better.
| Model | Test MAE (EUR) | Median absolute error (EUR) |
|---|---:|---:|
| train_median_baseline | 2,890,701 | 350,000 |
| previous_value_baseline | 537,817 | 100,000 |
| linear_regression | 525,474 | 101,480 |
| gradient_boosting | 489,436 | 95,046 |

The selected learned model beats the previous-value baseline on this test set. Never claim improvement unless supported by the baseline comparison.

## Limitations
- Market values are subjective estimates, not ground-truth ability or transaction prices. Previous value can dominate because estimates change gradually.
- Strict date ordering prevents temporal join leakage, but this snapshot lacks publication/revision timestamps. Historically corrected records and same-day publication timing cannot be fully audited.
- 54.9% of test rows have no observed appearance in the previous 365 days. This may reflect league coverage, inactivity or missing data.
- Missing appearances were discovered in Phase 2. No-history is marked; absent data is not proof of inactivity. Partial missing histories remain unresolved.
- Birth dates come from the current snapshot; treated as stable, not independently historically verified.
- Valuation frequency and surviving-player coverage introduce selection bias; rows are not independent players.
- No position, contract length, wages, injuries or advanced performance statistics. These omissions limit usefulness.
- Test MAE is row-weighted and can hide poor high-value-player performance; see mae_by_value_band.csv.
- A whole-test-set error is not an uncertainty interval. A valuation gap is not evidence of fraud or a guaranteed bargain.
- No retraining on validation/test was done. The saved artifact is the validation-selected train-only model, not necessarily the best test performer.

## Reproduce
```bash
python src/train.py
python -m unittest discover -s tests -v
```
Feature SQL: sql/ml_features.sql. Results: validation_scores.csv, test_metrics.csv, mae_by_value_band.csv, test_predictions.csv. Model: models/value_model.joblib (generated and not committed).
