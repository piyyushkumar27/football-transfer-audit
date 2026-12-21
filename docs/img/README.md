# Images and screenshot capture

## Included images

- `model-test-mae.png` is a report-generated chart from `reports/phase3/test_metrics.csv`. It compares the previous-value baseline and gradient-boosting test MAE; labels are rounded to the nearest EUR.
- `value-gap-coverage.png` is a report-generated chart from `reports/phase4/summary.json`. It shows the primary coverage statuses and is not a screenshot.
- `january-lab.png` is an unchanged copy of `reports/vibrant/step7-preview/january.png`.
- `twin-finder.png` is an unchanged copy of `reports/vibrant/step7-preview/twins.png`.

The two captured images are existing report artifacts, not fresh captures of the currently deployed site. They may contain third-party portraits; retain the credits and rights caveats in `reports/media/README.md` and `reports/redesign/README.md`. The current media catalogue uses Commons/Wikidata-verified portraits with per-image credits; the older redesign note separately records a 29-Transfermarkt-photo rights caveat. No new image ownership or licence is claimed.

## TODO: capture fresh deployed screenshots

No browser binary is available in this environment, so fresh deployed screenshots were not captured. When browser QA is available, capture these exact views from `https://piyyushkumar27.github.io/football-transfer-audit/`:

1. **Audit view:** open the default audit landing view and capture the full page. Save as `docs/img/audit-overview.png` and embed it in the README’s **Dashboard views** section.
2. **Value gaps:** open **Value gaps**, capture the full page with the above-model and below-model filters visible. Save as `docs/img/value-gaps.png` and embed it below the report-generated coverage chart. Do not reuse the older `deals.png` capture because its baked-in wording contains the term being removed.
3. **Twin finder:** open **Twin finder**, capture the full page with a selected player and neighbours visible. Save as `docs/img/twin-finder.png`, replacing the existing report capture.
4. **January lab:** open **January lab** and capture the full page. Save as `docs/img/january-lab.png`, replacing the existing report capture.

Use reduced motion and disable optional 3D/cinematic effects for consistent captures. Record the capture date and browser in this file when replacing the images.
