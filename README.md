# Football Transfer Audit
**An evidence-first data-analyst portfolio for recruiters: recorded fees, DuckDB SQL, player-value ML and a React dashboard.**

**[Open the live demo →](https://piyyushkumar27.github.io/football-transfer-audit/)**

## The question
**Where did Premier League transfer money go, and what did it buy?**

## Headline findings
1. **EUR 4,036,500,000 in known fees across 384 calendar-2025 movements.** Unknown fees remain unknown. ([source](reports/phase7/export_manifest.json))
2. **EUR 489,436 held-out test MAE vs EUR 537,817 for the previous-value baseline.** Lower is better; the target is estimated market value. ([source](reports/phase3/summary.json))
3. **116 eligible value-gap records out of 384 movements.** The other primary statuses are 200 zero-fee-unclassified, 34 unknown-fee and 34 insufficient-observed-minutes. ([source](reports/phase4/summary.json))

[Read **KEY_FINDINGS.md**](KEY_FINDINGS.md) for the source-linked synthesis and limitations.

![Held-out 2025 model MAE comparison](docs/img/model-test-mae.png)
*Report-generated chart from [`reports/phase3/test_metrics.csv`](reports/phase3/test_metrics.csv); values rounded to the nearest EUR.*

## How it works
```text
Download source data
→ Clean and preserve unknown fees
→ DuckDB SQL audits
→ Chronological ML valuation
→ Recruitment analysis → JSON export → React dashboard
```

<details>
<summary>Status, setup and historical notes</summary>

### Status
The previous README recorded local verification and deployment status. Current verification is summarized at the bottom; phase-specific evidence remains in `reports/`.

### Laptop setup
Install a supported Python version and Git, then create a virtual environment:

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python src/download.py
python src/clean.py
python src/analyze.py
python src/train.py
python src/recruitment.py
python src/export_dashboard.py
python src/export_wow.py
python -m unittest discover -s tests -v
```

Raw and processed Parquet files and fitted models are ignored; download, clean and train before running the full pipeline suite. The downloader records source metadata and hashes in `reports/`; retain the manifest because a future download may be a newer source version. The static app is deployed to GitHub Pages through `.github/workflows/deploy-pages.yml`.

### Method boundaries
- `fee_missing` means no usable numeric fee and is never replaced with zero; `fee_zero` remains unclassified, not proof of a permanent free signing. Loan and free-transfer type fields are unknown.
- Spending is known recorded fees, not total costs. Points are calculated from match results without official deductions; association is not causation.
- Valuations are estimates, not sale prices or transfer outcomes. Transfer-row valuations are not guaranteed pre-transfer quotes.
- Historical features use strictly earlier observations; current/highest values and current club are not retrospective features.
- Appearance data supports minutes, goals, assists and cards, not comprehensive playing-style twins. Value gaps do not establish post-transfer failure or misconduct.

</details>

## Dashboard views
Existing report captures and report-generated charts are shown for context; they are not fresh deployed-site captures.

![January lab — existing report capture](docs/img/january-lab.png)
*Existing capture: [`reports/vibrant/step7-preview/january.png`](reports/vibrant/step7-preview/january.png); [portrait credits](reports/media/README.md) and [rights caveats](reports/redesign/README.md).*

![Value-gap coverage — report-generated chart](docs/img/value-gap-coverage.png)
*Report-generated chart from [`reports/phase4/summary.json`](reports/phase4/summary.json); this is a chart, not a screenshot.*

![Twin finder — existing report capture](docs/img/twin-finder.png)
*Existing capture: [`reports/vibrant/step7-preview/twins.png`](reports/vibrant/step7-preview/twins.png).*

**TODO: capture fresh deployed screenshots for the audit, value-gap, twin-finder and January-lab views; see `docs/img/README.md`.**

## Phase 1 — Data audit and cleaning
Downloads and profiles the source tables, checks keys and dates, and flags fees without filling unknowns.
**Key result:** 3,551 candidate PL movements; zero and unknown fees remain distinct ([`reports/phase1_audit.md`](reports/phase1_audit.md)).
**Caveat:** zero is unclassified, not proof of a free permanent signing; loan/type fields are unavailable.
```bash
python src/download.py
python src/clean.py
```

## Phase 2 — DuckDB SQL
Runs inspectable SQL over cleaned Parquet for spending, points, correlations and signing windows.
**Key result:** pooled spend–points correlation **0.319**; Chelsea FC has the largest known incoming total, **EUR 2,879,550,000** ([`reports/phase2/summary.json`](reports/phase2/summary.json)).
**Caveat:** association is not causation, and known fees are not total costs.
```bash
python src/analyze.py
```

## Phase 3 — Player-value machine learning
Trains chronological valuation models using strictly earlier features and a held-out test period.
**Key result:** test MAE **EUR 489,436**, versus **EUR 537,817** for the previous-value baseline ([`reports/phase3/summary.json`](reports/phase3/summary.json)).
**Caveat:** the target is estimated market value, not a sale price or proof of transfer success.
```bash
python src/train.py
```

## Phase 4 — Recruitment value gaps and twins
Builds dated value gaps and limited-stat cosine neighbours without using future information.
**Key result:** **116** eligible gaps among **384** movements; the dated twin pool contains **4,146** players ([`reports/phase4/summary.json`](reports/phase4/summary.json)).
**Caveat:** gaps are descriptive model comparisons, not evidence of transfer success, failure or misconduct; fee timing is not a verified asking price.
```bash
python src/recruitment.py
```

## Phase 5 — React + Recharts dashboard
Exports static JSON and builds the audit, value-gap, twin-finder and January views.
**Key result:** checked-in payloads power the dashboard without a Python backend ([`reports/phase5/export_manifest.json`](reports/phase5/export_manifest.json)).
**Caveat:** snapshots are historical, not live transfer availability or asking prices.
```bash
cd web
npm ci
npm run dev
```

## Phase 6 — 3D and animation
Optional lazy-loaded 3D and motion with static, reduced-motion and no-WebGL fallbacks; analytical outputs are unchanged. [Implementation and validation](docs/phase6.md).

## Phase 7 — Matchday / stadium edition
Optional Matchday experiences and a button-only cinematic; the audit remains the default landing view. [Implementation and validation](docs/phase7.md).

## Phase 8 — League explorer and media catalogue
Adds an appearance-backed Premier League/La Liga explorer and an attributed media catalogue.
**Key result:** **14 seasons**, **37** Premier League clubs and **33** La Liga clubs; portrait coverage is partial ([`reports/media/README.md`](reports/media/README.md)).
**Caveat:** appearance lists are not official squad registrations; third-party marks and photos retain their owners’ rights.
```bash
cd web
npm run dev
```

## Supplemental Python transfer-row auditor
A deterministic CLI for user-supplied CSV/JSON rows; its configurable heuristics are not claims about dashboard transfers. See [`docs/PYTHON_CLI.md`](docs/PYTHON_CLI.md).

## Data, licensing and provenance
The raw source is Kaggle `davidcariboo/player-scores`, derived from Transfermarkt; its metadata labels the dataset CC0. Retain the source manifests and acknowledgement. The current media catalogue records Commons/Wikidata verification and per-image credits for locally stored portraits. The older [`reports/redesign/README.md`](reports/redesign/README.md) separately retains a rights caveat for 29 Transfermarkt-sourced photos. Dataset licensing is not a licence to third-party photography or club marks; see [`reports/media/README.md`](reports/media/README.md) for current credits and coverage. The Barlow Condensed font is distributed under the SIL Open Font License in `web/public/fonts/OFL.txt`.

## Verification
**Current refresh checks:** the explicit data-independent Python selection passed **60 pytest tests** and **15 unittest tests**; the standalone auditor passed **45 tests** with coverage; frontend tests passed **44/44**, Prettier passed, and the production build succeeded with the existing large-chunk warning.

**Not green or not run:** full unittest discovery ran **20 tests with 6 errors**, and full pytest collected **70 tests** with **60 passed, 5 failed and 5 errors**; the known cause is the absent ignored pipeline artifacts. This refresh did not execute GitHub Actions, run browser/deep-link QA, deploy, or capture fresh deployed screenshots. See [CHANGELOG_PRESENTATION.md](CHANGELOG_PRESENTATION.md) for commands and historical-versus-current evidence.
