# Key findings

**Guiding question:** Where did Premier League transfer money go, and what did it buy?

- **Recorded money →** Calendar-2025 movements contain **EUR 4,036,500,000 in known fees across 384 records** → [`reports/phase7/export_manifest.json`](reports/phase7/export_manifest.json).
- **Club spending →** Chelsea FC has the largest known recorded incoming total, **EUR 2,879,550,000** → [`reports/phase2/summary.json`](reports/phase2/summary.json).
- **Model check →** Held-out 2025 test MAE is **EUR 489,436** for gradient boosting versus **EUR 537,817** for the previous-value baseline → [`reports/phase3/summary.json`](reports/phase3/summary.json).
- **Value-gap coverage →** **116 of 384** movements are eligible value-gap records; primary exclusions are **200 zero-fee-unclassified**, **34 unknown-fee** and **34 insufficient-observed-minutes** → [`reports/phase4/summary.json`](reports/phase4/summary.json).
- **Spending and points →** The pooled club-season Pearson correlation is **0.319**; this is an association, not causation → [`reports/phase2/summary.json`](reports/phase2/summary.json) and [`reports/phase2/phase2_findings.md`](reports/phase2/phase2_findings.md).

## What the data CANNOT tell us

- Known fees are not total costs; missing fees stay unknown, and zero does not prove a permanent free transfer or loan status.
- Spending and points do not establish causation; wages, add-ons, injuries, squad context and counterfactuals are absent.
- Model values are estimates, not sale prices or transfer outcomes; a value gap is a descriptive comparison, not evidence of transfer success, failure or misconduct.
- Appearance coverage and historical timestamps/positions are incomplete, so comprehensive style, registration and availability conclusions are not supported.
