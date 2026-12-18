# Methodology and limitations page

A dedicated **Method** navigation page now gives the source-to-results workflow a readable home. The Key Findings link and footer link navigate to it. It covers the Kaggle/Transfermarkt snapshot, entity/date joins, fee-status distinctions, target/features/splits/model metric, and explicit limitations.

## Limitations now stated plainly
- No inflation adjustment: reported EUR amounts are nominal across eras.
- Transfer type is unavailable: zero-fee movements are not assumed to be permanent free signings; loan/return status is not inferred.
- Recorded fees may not include add-ons, bonuses and sell-on clauses; wages and other costs are outside spend totals.
- Selective player histories, missing references/appearance rows, and unavailable publication/revision timestamps affect observable coverage and historical reconstruction.
- Transfermarkt values are estimates, not transaction prices or ground truth.
- Model gaps/correlations do not establish a bargain, failure, waste, fraud or causation.

Model split and metrics are copied from the existing committed phase-3 report; no model was retrained and no app results changed. The page explains the rolling nowcast task, earlier-value/appearance features and 2013–2023 train, 2024 validation, 2025 held-out test.

## Verification
- Functional browser suite: 23 checks passed, including caveats and route behavior.
- Methodology keyboard/anchor suite: 8 checks passed at 320, 390, 768 and 1440 CSS px (`methodology_responsive.json`).
- Motion: 22, Matchday/WOW: 32, street-theme: 14, portrait-deck/kick: 7 checks passed; all 19 Node tests passed. Build and formatting passed.
- Screenshots at 390 and 1440px were inspected during development; final official captures will be recorded with the complete after-state report. Browser checks use software-rendered Chromium, not physical-device benchmarks.
