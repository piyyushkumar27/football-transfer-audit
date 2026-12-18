# Football Transfer Audit
**Piyush · BSc Mathematics · Data analyst portfolio**

Guiding question: **Where did Premier League transfer money go, and what did it buy?**
This is an evidence-first audit of recorded fees and model-based player-value estimates—not a verdict that any club or transfer was wasteful. Spending is not the same as value, and a model estimate is not proof of transfer success or failure.

**Live demo:** [piyyushkumar27.github.io/football-transfer-audit](https://piyyushkumar27.github.io/football-transfer-audit/)

**Source repository:** [github.com/piyyushkumar27/football-transfer-audit](https://github.com/piyyushkumar27/football-transfer-audit)

## Status
Latest re-check (18 Dec 2026): 44 frontend Node tests pass, the Prettier check passes and the
GitHub Pages production build succeeds (with a large-chunk advisory). Targeted Python CLI tests,
Ruff and mypy pass. The full data-pipeline Python suite could not run because ignored raw and
processed Parquet inputs are not present in this checkout; browser smoke suites were not run.
The per-phase counts below are historical. Phases 1–8 cover the data audit, SQL, ML, recruitment
tools, React dashboard, 3D/motion, Matchday edition and the two-league season explorer. The static app is deployed to GitHub Pages;
commits to `main` trigger a rebuild through `.github/workflows/deploy-pages.yml`.

## Laptop setup
Install Python 3.11/3.12 and Git. Unzip this project and open a terminal in its folder.

```bash
python -m venv .venv
```
Windows PowerShell: `.\.venv\Scripts\Activate.ps1`

macOS/Linux: `source .venv/bin/activate` (use `python3` to create the environment if needed).

```bash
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
The delivered workspace already contains compressed raw data and processed files;
the portable ZIP excludes those large files. Run the download command to obtain them.
No Kaggle credentials are required for the public endpoint used here. If Kaggle changes
access requirements, download the CSVs manually, compress them as .csv.xz or .csv.gz, and place them in data/raw/.
Keep exactly one compressed version of each table.

The downloader resolves a dataset version once and requests that version for all files.
The report records source metadata and SHA-256 hashes. A future download can be a newer
version, so expect counts to change; retain the manifest alongside your original data.

## Files
- `src/download.py`: downloads eight source CSVs, stores losslessly XZ-compressed originals.
- `src/clean.py`: profiles data, removes exact duplicates, parses dates, checks keys,
  preserves unknowns, flags transfers and identifies historical PL club seasons.
- `tests/test_clean.py`: checks fee logic, date flags and cleaned PL membership.
- `reports/phase1_audit.md`: readable results and limitations.
- `reports/data_quality.json`: full missingness, types, dates and reference checks.
- `reports/download_manifest.json`: original file hashes and source version.
- `data/processed/*.parquet`: typed, compressed analysis tables; generated, not committed.

## Transfer flag definitions
`fee_missing`: no usable numeric fee. Never replaced with zero.

`fee_zero`: source reports numeric zero. It may represent a free transfer, loan,
loan return or another zero-fee movement; it does not prove a free permanent signing.

`is_loan` and `is_free_transfer`: nullable booleans, all unknown because the transfer CSV
contains no type field. Obtain a sourced type-labelled transfer table to resolve these.

`after_source_cutoff`: date later than the source's reported update day. Excluded from
the PL candidate output, but retained in the full cleaned transfer table.

`pl_destination_in_season`: destination appears in Premier League matches in that
source-labelled transfer season. Not based on a club's current division.

`eligible_pl_record`: valid season/date, observed PL membership and not after cutoff.
This is a *candidate movement*, not a verified permanent signing or final model sample.

## Method boundaries for later phases
- Points from matches are on-pitch points; official deductions need another source.
- Spending totals will be known recorded fees, not total costs. Missing fees need coverage reporting.
- No wages/add-ons, no causal spending claims, no completed-season claims for partial seasons.
- Player valuations are estimates, not sale prices; transfer-row valuations are not guaranteed pre-transfer.
- Historical features must use strictly earlier observations. Current/highest values and current club
  cannot be used as retrospective pre-transfer features.
- Available appearances support minutes/goals/assists/cards, not rich passing/defensive style twins.
- A pre-transfer value gap estimates recruitment value, not actual post-transfer failure or misconduct.
  The dashboard's playful 'scam' label must never imply literal fraud.

## Git
If starting from the portable ZIP (which excludes Git history):
```bash
git init
git add .
git commit -m "Phase 1: audit and clean Transfermarkt data with pandas"
```
Raw/processed data and credentials are ignored. Source: Kaggle davidcariboo/player-scores;
Kaggle metadata lists CC0. Retain provenance and acknowledge Transfermarkt as original source.

## Phase 2: DuckDB SQL
```bash
python src/analyze.py
python -m unittest discover -s tests -v
```
Read `reports/phase2/phase2_findings.md`. All analytical queries live in
`sql/phase2.sql`. The runner builds in-memory views over Parquet and exports nine
result CSVs; rerun to recreate the database state. No separate database server needed.

### SQL concepts, simply
- `LEFT JOIN` keeps a club-season even if no transfer record matches it.
- `GROUP BY` rolls movement records up into club-season totals.
- Conditional aggregates count unknown/zero/positive fees separately.
- `UNION ALL` turns each match into a home-club and an away-club record.
- `CASE` turns a result into 3, 1 or 0 on-pitch points.
- `LEAD` finds the next recorded movement so minutes are not credited after departure.
- `NULLIF` avoids division by zero without inventing an efficiency score.
- `DENSE_RANK` gives tied values the same rank.

### Best/worst signing limitation
We report *playing-time efficiency* among recorded fees >= EUR 5m with a complete
365-day follow-up inside observed PL coverage. This is not a model of quality,
financial return, or literal waste. No final 'worst club' winner is declared.
The follow-up also stops at the next recorded player movement. No fees are imputed.

Phase 2 tests reconcile spending, missing-fee counts, point totals, join cardinality,
ranking eligibility and division by zero. A synthetic fixture tests inclusive start,
exclusive end, buying-club filtering and PL-only filtering of appearances.

### Additional source-quality finding in Phase 2
Pépé's August 2019 transfer exists, but his subsequent first-year Arsenal appearance
rows are absent while later rows exist. Zero observed minutes therefore cannot
safely be interpreted as zero actual minutes. `zero_minute_review.csv` retains these
cases without a worst-signing rank. The efficiency ranking additionally requires
positive observed minutes and no next movement shortening the window. This is a
restricted exploratory comparison and excludes some genuine unsuccessful signings.
It cannot be advertised as a definitive best/worst-signing leaderboard.

## Phase 3: player-value machine learning
```bash
python src/train.py
python -m unittest discover -s tests -v
```
Run from the project root after cleaning. On a laptop with many CPU cores, optionally
set `OMP_NUM_THREADS=2` to keep gradient boosting's resource usage modest.

- Target: Transfermarkt estimated market value, not fee, across available leagues.
- Train: 2013–2023; validation: 2024; untouched evaluation period: 2025.
- Features: strict earlier valuation, days since valuation, age, and strictly earlier
  365-day minutes/goals/assists/cards. No current club/value/highest value/latest position.
- Linear regression uses a log target, imputation and scaling; gradient boosting uses
  absolute-error loss on EUR with four validation-only hyperparameter combinations.
- Test EUR MAE: last-value baseline 537,817; linear regression 525,474;
  gradient boosting 489,436. The model was selected on validation, not test.
- Same players may span splits. Prior observations within the test year are permitted
  for later dates: rolling nowcasting, not an all-at-once future-year forecast.
- 54.9% of test rows lack preceding-year appearance records. Missing coverage is not inactivity.
- Read `reports/phase3/phase3_findings.md` for full results and limitations.

`data/processed/ml_features.parquet` and `models/value_model.joblib` are generated.
The portable Phase 3 ZIP includes the fitted artifact but excludes large raw/processed
data. Run download/clean/train to regenerate all outputs. Only load model artifacts
from trusted sources; joblib uses Python pickle serialization.

### Tests added in Phase 3
A controlled fixture changes same-day/future values and appearances and confirms
historical features do not change. Other tests check date boundaries, actual feature
chronology, split separation, train-only imputation and MAE recomputation from CSVs.
Generated Parquet encoding now uses Zstandard compression; round-trip values were
verified unchanged to reduce workspace storage.

## Phase 4: recruitment value gaps and cosine twins
```bash
python src/recruitment.py
python src/recruitment.py --player-id 418560
```
The second command shows five statistical neighbours for Haaland in the actual
January 2025 pool. It is not a claim that the players have equivalent ability.

### Deal-price audit
- Scope: calendar-2025 incoming Premier League movements (384 records).
- 116 eligible value gaps; 200 zero-fee-unclassified, 34 unknown-fee and
  34 insufficient-observed-minute records excluded from scoring.
- All player inputs strictly precede the transfer day. The model is frozen from
  Phase 3 and only used after the end of its 2024 selection period.
- Formula: `100 * (predicted_value - fee) / max(predicted_value, fee)`.
- Positive means fee below model value; negative means above. Not proof of a
  good/bad signing, actual waste, fraud or post-transfer success.
- The recorded fee is an observed comparison cost, not a model feature and NOT a
  verified advance asking price. A literal pre-transfer-only decision tool needs
  a dated quote or user-entered offer instead. This source cannot provide that.
- No zero-fee 'steal' classification: free/loan/return types are still unknown.

### Twin finder
Snapshot January 1, 2025, preceding 365 days, 900 observed-minute minimum,
4,146 players. Goals/assists/yellow cards/red cards per 90 are standardized on that
snapshot and compared with cosine similarity. Self excluded; ties by player ID.
This is a limited attacking/disciplinary comparison, not a position-aware or
comprehensive playing-style twin. Near-1 similarity is not near-identical ability.

Report: `reports/phase4/phase4_findings.md`. Full CSVs include dated model inputs,
coverage statuses and twin vectors. `data/processed/recruitment.json` is a generated
framework-independent dashboard payload; it is not a live/current recommendation feed.

Seven Phase 4 tests cover the date guard, exact inference/training feature parity,
same-day/future exclusion, safe score bounds, scaler dating, cosine/self/tie handling,
and exported coverage checks. All 20 tests across Phases 1–4 passed.

## Phase 5: React + Recharts dashboard
**Fastest way to open the dashboard (Python not required):** install Node.js 20.19+
or 22.12+, then run:
```bash
cd web
npm ci
npm run dev
```
Open the local address printed by Vite. The checked-in `web/public/data/` JSON files
are audited static exports, so the dashboard works without Kaggle credentials,
a Python backend, external fonts or live APIs. They are not a current transfer feed.

### Views
1. **The audit:** season filters, club report cards, recorded-spend chart, spending/points
   history and a ledger with exact values. Non-participating clubs show an empty state.
2. **Value gaps:** positive/negative gaps, unscored movements, player/club filters and
   expandable pre-transfer dates. Deliberately avoids asserting literal scams.
3. **Twin finder:** lazy-loads the 4,146-player January 2025 pool; browser cosine matches
   the Python reference. Includes selectable neighbours, exact per-90 rates and a
   pair-normalized display radar (not the cosine calculation).
4. **January lab:** historical January 2025 screen, previous-valuation ceiling and age
   filters, session watchlist and CSV export. No asking-price or availability claim.

### Rebuild data and production assets
From the project root, after completing the Python pipeline:
```bash
python src/export_dashboard.py
cd web
npm test
npm run build
npm run preview
```
`export_dashboard.py` reconstructs January features strictly before 2025-01-01,
uses the frozen model and records export hashes. JSON metadata reads model errors
from Phase 3 results; it is not a live service. Names are descriptive snapshot labels,
not guaranteed historical name spellings. The last-observed club is not guaranteed
January registration or transfer availability.

Frontend source: `web/src/main.jsx` (views), `Charts.jsx` (lazy-loaded charts),
`analytics.js` (testable calculations) and `style.css` (responsive sports-brand design).
React Three Fiber, drei and Framer Motion are now integrated in Phase 6 (see below).

### QA
- 22 Python tests and 6 Node tests passed.
- Production build passed; npm reported zero dependency vulnerabilities at installation.
- Optional browser smoke test passed 17 checks at 1440px, 768px and 390px, including
  navigation, filters, empty states, twins, saved watchlist, CSV download and zero
  uncaught JS errors. Mobile/tablet checks requested reduced motion.
- Charts have data-table equivalents; native labelled inputs and visible keyboard
  focus are included. This is not a full accessibility certification.

Optional browser test (keep the Vite server running):
```bash
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python web/scripts/browser_smoke.py
```
The default test URL is localhost:5173; override with BASE_URL to test a production
preview. Screenshots/downloads go into ignored `web/test-results/`.

### Storage/provenance note
Raw originals are now losslessly XZ-compressed to reduce workspace size. Each file's
uncompressed SHA-256 was verified against the original Phase 1 manifest before the
gzip copy was removed. Cleaning accepts either format and rejects duplicate tables.
No source records or computed results were changed by recompression.

## Phase 6: 3D and animation
The same frontend commands launch the upgraded interface. The hero now has a
procedural 3D football with a glowing ring, pointer rotation and native left/right,
reset, pause and 3D-off buttons. No external model or HDR asset is downloaded.

`HeroVisual.jsx` lazy-loads `FootballScene.jsx` only for eligible visible scenes.
`footballGeometry.js` constructs 12 curved pentagons and 20 hexagons from a truncated
icosahedron. React Three Fiber renders the scene; drei supplies the floor grid.

Framer Motion handles scroll reveals, tab/filter layout transitions, count-up KPI
values and player-card flips to their input audit. Recharts animates on entry and
updates. Flip controls support keyboard focus transfer and Escape. Final KPI values
are accessible independently of the visual tween.

### Motion/performance policy
- Phones/tablets start static. Optional 3D is DPR 1, lower geometry detail, demand-only
  rendering and no automatic float/spin. The canvas blocks touch scrolling only
  within the intentionally enabled interactive scene.
- Desktop caps DPR at 1.5. Continuous rendering stops when paused, offscreen or hidden.
- Reduced-motion mode stays static, skips animation and does not request the scene
  chunk. No-WebGL and lost-context cases retain the SVG hero and functioning audit.
- Disable 3D to unmount the canvas. No heavy bloom, physics or network-loaded assets.
- Build warns that the lazy 3D chunk is ~939 KB minified (~252 KB gzip). Main JS is
  ~149 KB gzip, charts ~140 KB gzip. No real-device performance score is claimed.

Validation: 22 Python tests, 11 frontend tests, 17 core browser checks and 22 dedicated
motion checks passed. Detailed checklist and caveats: `reports/phase6/phase6_delivery.md`.

```bash
# Production preview, web directory
npm run build
npm run preview -- --port 5173

# Optional browser QA, another terminal at project root
python web/scripts/motion_smoke.py
```
Screenshots are generated under ignored `web/test-results/`. The portable Phase 6 ZIP
includes frontend source, static data and the lockfile; dependencies/build output
are regenerated with npm ci / npm run build. Phase 7 adds the Matchday experiences below.

## Phase 7: Matchday / stadium edition
Open **Matchday** in the header, or the €100M challenge banner on the audit page.
The stadium hero now has tiers, floodlight towers, stylized beams, stars and a local
licensed display font. The original data and model outputs are unchanged.

### Experiences
- **The director:** EUR 100m, three real historical profiles, editable proposed fees,
  budget checking, five declared heuristic grades, PNG result card and restoreable
  share URL. Hypothetical offers are not asking prices; club acceptance is NOT modelled.
- **Sign Piyush:** a flipping analyst card, disabled contact placeholders, unfilled
  numerical skills, confetti and HERE WE GO! headline. Add your actual contact details
  in `web/src/portfolio.js`. With no email configured, no addressed draft is opened.
- **Player battle:** dated per-90 cards and morphing radar, not overall ability ratings.
- **Time machine:** season slider and recorded-fee race with historical memberships.
- **Transfer galaxy:** opt-in 3D planets and directed comets; selectable 2D map and
  exact route ledger remain usable on mobile/no-WebGL/reduced-motion paths.
- **The story:** three actual findings, with a CSS-3D documentary-style pitch camera.
- **Money under review:** decorative rain and above-model fee gaps—not proven waste.

Use **Play the matchday intro** on the audit page for the optional cinematic. It can
always be skipped (or dismissed with Escape); mobile/no-WebGL uses a lite treatment,
reduced motion is static. Initial access to the audit is never gated by the intro.

### Data/logic
`src/export_wow.py` publishes a reconciled calendar-2025 route map: 384 movements,
33 grouped routes, EUR 4,036,500,000 in known fees. Ten major destination clubs have
individual nodes; all other clubs are grouped. No invented transfer routes.

`web/src/wow-logic.js` contains pure tested game math, share validation, race ranking
and gap sums. Share URLs contain only selected player IDs and proposed fees. PNGs
are drawn locally, not uploaded. Model grades are NOT trained sporting-success
predictions. Lower offers mechanically improve a grade without establishing that
any club would accept them. This is an educational valuation sandbox, not a realistic
negotiation simulator or current recruitment advice.

### Validation
23 Python tests, 19 Node tests and 71 browser checks passed (17 core + 22 motion +
32 wow flows). Production build and formatting check passed. This is not a full
accessibility/security audit or a real-device graphics performance benchmark.

```bash
python src/export_wow.py
# Production server running separately on 5173
python web/scripts/wow_smoke.py
```
Detailed scope and limitations: `reports/phase7/phase7_delivery.md`. The font's SIL
Open Font License is in `web/public/fonts/OFL.txt`; no runtime third-party font request.
Public deployment is intentionally not part of this source release.

### Editorial visual revision
The interface now uses an ivory / midnight / copper editorial theme, a procedural football ground, rotating sourced player photocards and a kick interaction. See [redesign notes, validation and image-rights caveats](reports/redesign/README.md). Dataset licensing is not a license to third-party photography.

## Phase 8: League explorer and media catalogue
The app includes an appearance-backed club and player explorer for the **Premier League and La Liga**, covering 2012/13–2025/26 (14 seasons). It contains 20 clubs per league-season, 37 distinct Premier League clubs, 33 distinct La Liga clubs, 2,466 and 2,677 distinct players with recorded appearances respectively. These are not official squad-registration lists; a player absent from the appearance data may still have been registered.

The explorer displays club marks before names. The local catalogue contains 70 club SVGs and 1,333 player thumbnails verified against Wikimedia Commons metadata, with per-photo source, credit and licence details retained. Coverage is partial (897/2,466 Premier League players; 584/2,677 La Liga players); unverified portraits use initials. Club marks remain their owners’ trademarks. See [`reports/media/README.md`](reports/media/README.md) for source notes, coverage and rights caveats.

### Run the web app
The static data needed by the app is included, so no Kaggle download or Python data pipeline is required just to run the site:

```bash
cd web
npm ci
npm run dev -- --port 5175
```
Open `http://localhost:5175`. To verify the frontend:

```bash
npm test
npm run build
```

The league browser smoke test also needs Playwright installed in Python and the web server running:

```bash
python scripts/league_explorer_smoke.py
```

The League Explorer uses React/Vite; model and data preparation are documented in earlier phases. GitHub Pages builds and publishes the static app from `main` using `.github/workflows/deploy-pages.yml`. The Pages build sets the project-site base path so data, fonts, portraits and logos load from the repository subpath.
## Supplemental Python transfer-row auditor
This branch also includes a small deterministic Python CLI for screening user-supplied CSV/JSON transfer rows. It is separate from the evidence-backed portfolio analysis above: its configurable rules are heuristics, not claims about the transfers or clubs in the dashboard. See [`docs/PYTHON_CLI.md`](docs/PYTHON_CLI.md) for setup, accepted fields, rules, reports and development commands.
