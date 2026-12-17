# Value-model validation audit — read-only review

## Bottom line
Validation is **already present** in the committed Phase 3 code and outputs. No new validation script, retraining, model-output change, or app wording change was made in this step.

## What the code does
- **Task/target:** predict the Transfermarkt estimated market value in EUR at a valuation date. This is a rolling nowcast across available leagues, not a Premier League transfer-fee or future sale-price model.
- **Chronological split:** train 2013–2023 (458,884 valuation rows); validation 2024 (45,376); held-out test 2025 (45,482). Same players can appear in multiple splits; 87.2% of test rows were present in training. Earlier 2025 observations are available as historical inputs for later 2025 nowcasts.
- **Features:** strictly earlier market value and elapsed time, age, and strictly earlier 365-day appearances/minutes/goals/assists/cards and derived rates/history flags. The code rejects same-day/future feature dates. Training-only imputation/scaling is used where applicable. Validation selects the declared gradient-boosting settings and model family; the test is not used for selection.
- **Models and metrics:** linear regression and histogram gradient boosting; MAE (mean absolute error) and median absolute error. MAE is row-weighted in the full held-out set.
- **Naive baselines:** training median and previous observed valuation (using the training median if a previous value is unavailable).

## Existing held-out 2025 results
| Model | MAE (€) | Median absolute error (€) |
|---|---:|---:|
| Training-median baseline | 2,890,701 | 350,000 |
| Previous-value baseline | 537,817 | 100,000 |
| Linear regression | 525,474 | 101,480 |
| Gradient boosting (selected) | 489,436 | 95,046 |

The selected gradient-boosting model is better than the previous-value baseline on this single held-out year by the reported MAE and median absolute error. This comparison does not establish generalization to other years, transfer outcomes, or players outside the observed valuation process.

## Where error is largest in the existing subgroup output
The target-value bands in `reports/phase3/mae_by_value_band.csv` show the highest absolute error in the >€10m band: 3,075 test rows and €3,641,205 gradient-boosting MAE, compared with €3,906,203 for the previous-value baseline. The 1m–10m band has 13,336 rows and €648,852 MAE; the 0–1m band has 29,071 rows and €82,926 MAE. Absolute errors are not directly comparable as relative errors across target bands. The total-set score can therefore hide the larger euro errors on high-valued players.

Other important stress points already documented: 54.9% of held-out rows have no observed appearance in the prior 365 days; 12.8% of test rows are players not seen in training; no publication/revision timestamps are available; estimates are subjective values, and the whole-test error is not an uncertainty interval.

## Uncertainty
No prediction intervals, calibrated uncertainty bands, coverage guarantees, or uncertainty estimates are produced. MAE and median absolute error summarize error; neither says how uncertain an individual prediction is.

## Wording flagged for Piyush — not silently changed
The overview Matchday teaser currently says **“One model-based verdict.”** This may sound more conclusive than the evidence supports, especially because the director-grade feature is a declared heuristic and the underlying player value is an estimate with no individual uncertainty range. The current caveats elsewhere help, but I recommend replacing “verdict” with a neutral phrase such as “one evidence-based review” or “one model-informed assessment.” No wording was changed pending your direction, as requested.

## Reproducible source files inspected
`src/train.py`; `sql/ml_features.sql`; `reports/phase3/phase3_findings.md`; `reports/phase3/summary.json`; `reports/phase3/validation_scores.csv`; `reports/phase3/test_metrics.csv`; and `reports/phase3/mae_by_value_band.csv`.

No app results were changed. No deployment was performed. Test claims are based on committed output files; model retraining was not run in this read-only audit.
