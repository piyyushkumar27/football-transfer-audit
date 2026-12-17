# Football Transfer Audit
**Piyush · BSc Mathematics · Data analyst portfolio**

Question: which Premier League club used its transfer budget least effectively?
No answer is claimed yet. Spending is not the same as waste.

## Status
Phase 1 complete: public data download, pandas cleaning, quality report and tests.
SQL, ML and the dashboard are deliberately not started.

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
python -m unittest discover -s tests -v
```
The delivered workspace already contains compressed raw data and processed files;
the portable ZIP excludes those large files. Run the download command to obtain them.
No Kaggle credentials are required for the public endpoint used here. If Kaggle changes
access requirements, download the CSVs manually, gzip them, and place them in data/raw/.

The downloader resolves a dataset version once and requests that version for all files.
The report records source metadata and SHA-256 hashes. A future download can be a newer
version, so expect counts to change; retain the manifest alongside your original data.

## Files
- `src/download.py`: downloads eight source CSVs, stores losslessly gzipped originals.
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
