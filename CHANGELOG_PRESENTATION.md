# Presentation refresh changelog

**Date:** 2026-12-21  
**Scope:** findings-first documentation, source-linked report imagery, neutral interface wording, and CI test organization. No raw data, processed tables, fitted models, or analytical results were synthesized or regenerated.

## Documentation and findings

- Reworked `README.md` around the headline findings, with links to the underlying reports and a condensed setup/method section.
- Added `KEY_FINDINGS.md` for the source-linked synthesis, including fee coverage, club spending, model error, value-gap coverage, and the association-not-causation limitation.
- Added concise `docs/phase6.md` and `docs/phase7.md` implementation/run notes. Their validation sections point to the historical `reports/phase6/` and `reports/phase7/` evidence rather than presenting those claims as checks run in this refresh.
- Added this changelog and completed the README’s provenance and verification summary. Historical report files and analytical payloads were left unchanged.

## Images and provenance

- Added `docs/img/model-test-mae.png`, a report-generated chart from `reports/phase3/test_metrics.csv`, and `docs/img/value-gap-coverage.png`, a report-generated chart from `reports/phase4/summary.json`.
- Added unchanged report captures `docs/img/january-lab.png` and `docs/img/twin-finder.png` from `reports/vibrant/step7-preview/`.
- Documented the distinction between historical captures, report-generated charts, and fresh deployed screenshots in `docs/img/README.md`.
- Recorded the current Commons/Wikidata-verified portrait credits separately from the older 29-Transfermarkt-photo rights caveat in `reports/redesign/README.md`. Dataset licensing is not treated as permission for third-party photography or club marks.
- Fresh deployed screenshots remain TODO; no new screenshot or browser result is claimed.

## Interface wording and access

- Replaced legacy value-judgment wording in the audit, value-gap, player-profile, Matchday, data-showpiece, metadata, and related browser-check text with factual recorded-fee and model-gap language.
- Preserved the analytical caveats: unknown fees remain unknown, zero-fee records remain unclassified, spending is not total cost, and model gaps are not transfer-outcome evidence.
- Static review confirms the default view is still `overview`; the cinematic is mounted only by **Play the matchday intro**; the data showpiece is an inline, explicitly linked section rather than an access gate. Browser/deep-link QA is still pending.

## CI organization

- `python-pipeline` now runs the explicit 15-test data-independent `unittest` selection listed in `.github/workflows/ci.yml`.
- Together, the required Python jobs exercise the 60-test data-independent set: 45 standalone auditor tests plus the 15 pipeline tests. The source tests were not removed or weakened.
- The optional manual `python-full-data` job retains full unittest discovery and complete pytest discovery, with a preflight checklist for the processed Parquet files, `recruitment.json`, `value_model.joblib`, and `twin_scaler.joblib`.
- The full-data job is a preflight for a runner workspace where the ignored artifacts have been restored; a clean GitHub-hosted checkout does not supply those files. It was not executed here.
- The web job runs the existing Node tests, formatting check, and GitHub Pages-path production build. The standalone auditor job uses `python -m pytest` consistently.
- Workflow YAML parsing and the artifact-check shell syntax were validated locally; GitHub Actions itself was not run.

## Verification in this refresh

| Check | Result |
| --- | --- |
| Explicit 15-test `python -m unittest -v` selection from `python-pipeline` | **15 passed** |
| Explicit data-independent pytest selection (60 tests; artifact-dependent tests deselected) | **60 passed** |
| Standalone auditor `python -m pytest --cov=football_transfer_audit ...` | **45 passed**, coverage reported |
| `cd web && npm test` | **44/44 passed** |
| `cd web && npm run format:check` | **Passed** |
| `cd web && npm run build` | **Succeeded**; existing large-chunk warning remains |
| `python -m unittest discover -s tests -v` | **20 tests, 6 errors**; missing ignored artifacts are the known cause |
| `python -m pytest -o addopts='' -q` | **70 collected: 60 passed, 5 failed, 5 errors**; not green without the artifacts |
| Prettier YAML parse and artifact-check `bash -n` | **Passed** |

The 15 unittest IDs are the explicit list in `.github/workflows/ci.yml`. The 60-test pytest selection was run with:

```bash
python -m pytest -q --ignore=tests/test_analysis.py \
  --deselect=tests/test_clean.py::CleaningTests::test_outputs_and_membership \
  --deselect=tests/test_recruitment.py::RecruitmentTests::test_inference_training_feature_parity \
  --deselect=tests/test_recruitment.py::RecruitmentTests::test_real_outputs_obey_coverage_and_timing \
  --deselect=tests/test_training.py::TrainingTests::test_real_features_are_strictly_earlier \
  --deselect=tests/test_wow.py::WowExportTests::test_galaxy_reconciles_to_actual_movements
```

The passing subsets are not a claim that full Python discovery or full pytest is green. Historical validation recorded in `reports/phase6/phase6_delivery.md` and `reports/phase7/phase7_delivery.md` is separate from the results above.

## Remaining work

1. Restore the real ignored raw/processed/model artifacts with the documented pipeline, then run full unittest discovery and full pytest without deselections.
2. Run GitHub Actions and browser/deep-link QA, including default audit access, opt-in cinematic behavior, and the data-showpiece link.
3. Deploy if requested and capture fresh deployed screenshots for the audit, value-gap, twin-finder, and January-lab views.
