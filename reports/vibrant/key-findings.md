# Key findings block

The dashboard now opens with a four-card, approximately 30-second summary and a visible **Limitations and method** control. All displayed counts are calculated from the already-committed `clubSeasons` data loaded by the app; the model MAE comes from the existing metadata/result. No new data or conclusions were introduced.

1. **3,551 PL candidate movements.** These are candidate records, not verified permanent signings; the source does not classify loans/free transfers.
2. **2,000 zero-fee, 313 unknown-fee, 1,238 positive-fee records.** Zero is not treated as unknown, and a numeric zero does not establish a free permanent transfer.
3. **Chelsea — €2.88bn highest known recorded incoming total across 14 observed PL seasons.** Nominal recorded fees only; not net spend, full cost, or evidence of waste.
4. **€489,436 held-out 2025 value MAE.** The target is estimated player market value across available leagues, not a transfer fee or transfer outcome; MAE is not an uncertainty interval.

Sources: `reports/phase1_audit.md`, `reports/phase2/phase2_findings.md`, `reports/phase3/phase3_findings.md`, and `web/public/data/audit.json` metadata. The assertions and expected values are covered by `web/scripts/browser_smoke.py`.

## Validation for this step
- Build and Prettier check passed; all 19 Node tests passed.
- Functional browser suite: 21 checks passed (includes source-backed values and method-link behavior).
- Motion: 22; Matchday/WOW: 32; street-theme: 14; portrait-deck/kick: 7 checks passed.
- Additional responsive check: key findings displayed with no page-level horizontal overflow at 320, 390, 768 and 1440 CSS px.
- Browser suites are software-rendered Chromium checks, not device benchmarks.
- No analytical outputs were modified and no deployment was performed.
