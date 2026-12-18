# Football Transfer Audit — final implementation report

**Current state:** Steps 1–11 are completed and committed; Step 12 documents the before/after evidence and a future-owner checklist. **Nothing has been deployed.** No model output, source analysis, transfer record, fee state, or finding was changed during the design, palette, or Three.js work.

## Work completed by step

| Step | Commit | Result |
|---|---|---|
| 1. Baseline | `195674c` | Recorded responsive baseline screenshots and bundle sizes for later comparison. |
| 2. Non-verdict framing | `f3279e1` | Reframed the hero/title around an evidence-first question; preserved the distinctions between recorded fees, estimated values and outcomes. |
| 3. Existing-results findings | `f46a832` | Added four source-backed quick-read findings, including movement/fee states, recorded-spend leader and held-out MAE. |
| 4. Methodology/limitations | `815b39d` | Added a dedicated page for data joins, fee states, model task/splits/metric and limitations. |
| 5. Model validation audit | `0314cf1` | Read-only audit of existing code and committed results; no retraining or output change. Findings: `reports/vibrant/model-validation-audit.md`. |
| 6. Palette tokens/contrast | `eb6368b` | Centralized vibrant tokens and pairings, introduced WCAG checks, and tuned orange for permitted text use. |
| 7. Apply palette across views | `0dd688a` | Styled overview, Value gaps, Twin Finder, January Lab, Matchday, charts, tables and footer; added chart-series keys and responsive/contrast QA. |
| 8. Three.js audit/refactor | `be27b7b` | Audited lazy loading and geometry cleanup; consolidated duplicate WebGL2 detection into a tested, cached, context-releasing helper. |
| 9. Independent 3D modules | `96453d1` | Split Galaxy and Cinema into independently lazy scene modules; tested that activating either does not fetch the other's scene code. |
| 10. Effects modes | `e43dd1a` | Added persisted Full / Reduced / Off modes, system reduced-motion precedence, keyboard-accessible selector and static/low-power fallbacks. |
| 11. Performance report | `55411ea` | Added reproducible software-rendered resource measurements and disclosed their limitations. |
| 12. Final report/checklist | This documentation change | Collected before/after evidence and remaining review items; not a deployment authorization. |

The redesign foundation predates this sequence (`8b2fb9e`, `ea5ba17`).

## Before/after summary

### Story and evidence

- The hero now asks **“Where did Premier League transfer money go, and what did it buy?”** rather than implying a verdict.
- The quick-read block and methodology page surface the existing analysis without changing it. Fee states remain distinct: zero is not proof of a free permanent signing, and unknown is never treated as zero.
- Chelsea remains the highest known incoming recorded-spend club in the observed audit: **€2.88bn across 14 observed PL seasons**. This is not a waste ranking, net-spend claim, causal finding or proof of failure.
- The app retains its existing caveats: estimated value gaps are model outputs, not market values, asking prices, causal effects, transfer outcomes or evidence of waste.
- The full results and source trail are retained in the app and the reports linked below.

### Contrast and visual system

- Final palette: cobalt, orange and off-white with shared tokens. Orange was tuned from the earlier unsuitable `#ff632e` to `#f04f24`; low-contrast orange-on-cobalt text is rejected, and orange on light surfaces is limited to permitted large-text/UI or decorative use.
- Current token audit: **10 tokens, 100 ordered pairs, 21 approved pairings, 0 approved-pair failures**.
- Current rendered browser QA: **30 representative text/surface pairs, 0 failures**. Checks cover the effects selector, navigation, key findings, charts, Value gaps, Matchday, footer and methodology. This is a representative automated check, not a full-page accessibility certification.
- Fixes included a dark-footer photo-source link changed to yellow, Matchday actions moved to yellow-on-cobalt, and disabled actions restored to full readable opacity.
- Exact results: `reports/vibrant/contrast_audit.json`, `reports/vibrant/contrast_browser_qa.json`; palette notes: `reports/vibrant/contrast.md` and `reports/vibrant/step7-app-wide-palette.md`.

### Validation and model caveats

The existing model is a rolling nowcast of Transfermarkt estimated values, **not** a transfer-fee or future-sale-price model. Existing chronological split: 2013–2023 train, 2024 validation, 2025 held-out test. The recorded held-out 2025 MAEs are **€489,436** for gradient boosting, **€525,474** for linear regression, **€537,817** for the previous-value baseline, and **€2,890,701** for the training-median baseline. No individual prediction interval or uncertainty coverage is produced. The test rows overlap players across time; **87.2%** of test rows were seen during training, and **54.9%** have no observed appearance in the preceding 365 days. High-value subgroup errors are larger in euros. Full methodology and caveats are preserved in `reports/vibrant/model-validation-audit.md`.

**Wording still flagged, not silently edited:** the Matchday teaser says **“One model-based verdict.”** The existing report recommends a more neutral phrase because the director grade is heuristic and model values have no individual uncertainty interval. It was preserved pending the user's direction.

## Bundle and software-rendered performance

The Vite build passes but continues to warn about chunks over 500 kB. The shared React Three Fiber/Three runtime remains about **929,945 raw bytes / 246,712 deterministic-gzip bytes**. It is not hidden or described as solved.

| Asset | Step 1 baseline bytes / gzip | Current bytes / gzip | Change bytes / gzip |
|---|---:|---:|---:|
| Main JS | 474,172 / 154,922 | 486,798 / 158,702 | +12,626 / +3,780 |
| Charts JS | 491,824 / 139,134 | 492,363 / 139,212 | +539 / +78 |
| Three.js shared runtime | 933,516 / 248,195 | 929,945 / 246,712 | −3,571 / −1,483 |
| CSS | 84,839 / 17,863 | 113,535 / 22,308 | +28,696 / +4,445 |

Deterministic gzip is level 9 with mtime 0. The individual Galaxy/Cinema module sizes and lazy-load evidence are in `reports/vibrant/threejs-lazy-modules.md` and `reports/vibrant/three_lazy_qa.json`.

A local Playwright Chromium / SwiftShader run recorded initial JavaScript resource transfer of **556,101 bytes in Full** versus **301,133 bytes in Reduced** and **301,133 bytes in Off**; Reduced/Off did not request the shared 3D runtime. These numbers are local resource measurements, **not** a 45.8% real-device speed claim. Scene-specific incremental module requests in the warmed Full page were 6,313 transferred bytes for Galaxy and 1,365 for Cinema; the shared runtime had already been loaded by the hero. Detailed method/results: `reports/vibrant/performance.md` and `performance_browser.json`.

## Validation status

Latest completed run after the final app build:

- Formatting check: pass; production build: pass with the known large-chunk warning.
- Node tests: **26/26 pass**.
- Browser suites: functional **23**, motion **22**, WOW **32**, street **14**, redesign responsive/keyboard **8**, methodology responsive/keyboard **8** — all pass.
- New checks: app-wide responsive **25**, isolated lazy 3D modules **2**, effects modes **10**, rendered contrast **30 pairs / 0 failures**.
- Responsive coverage includes **320, 390, 768 and 1440 px** with no page-level horizontal overflow in the relevant suites. Reduced-motion, Full/Reduced/Off, keyboard details, no-WebGL fallbacks and separate scene loading are covered.
- Browser measurements are software-rendered only. No physical-device FPS, GPU, battery or memory benchmarks were run.

## Work deliberately not done

- **No deployment.** The user explicitly prohibited deployment; this report does not request or authorize one.
- No model retraining, output alteration, transfer-data edits, fee-state collapse, source attribution changes or unverified new findings.
- No unsupported portrait/contact/resume details were added.
- No claim of physical-device performance or full-page WCAG certification.
- The shared 3D runtime was not optimized away; the large-chunk warning remains documented.
- The “One model-based verdict” wording remains unchanged pending direction.

## Future-owner pre-deployment checklist — not a deployment instruction

**This checklist is for a future review only. Deployment remains prohibited by the standing instruction.**

### Evidence and content

- [ ] Re-run the committed data/model validation pipeline and reconcile its outputs to the cited source snapshots; confirm the 3,551 candidate movements and all fee states still reconcile.
- [ ] Check every chart/table/callout against its source. Keep unknown fees separate from zero; do not call recorded spend waste or estimated values market/asking prices.
- [ ] Confirm the model task, dates, splits, held-out metrics, subgroup errors, overlap, no-appearance coverage and uncertainty limitations remain accurate.
- [ ] Decide whether “One model-based verdict” should be replaced with neutral wording; do not change it without that review.
- [ ] Recheck dataset and photo-image licensing separately; Kaggle dataset terms do not automatically license third-party portraits. Verify each image/source/attribution and retain the illustrative-portrait caveat.

### Accessibility and compatibility

- [ ] Perform a human keyboard-only pass through all views, forms, dialogs, charts and the Full/Reduced/Off selector; verify visible focus and return focus after dialogs.
- [ ] Conduct screen-reader checks (at minimum one desktop and one mobile reader); confirm chart text alternatives, disabled-control explanations, navigation state, mode announcements and all static fallbacks.
- [ ] Run a full accessibility scanner and manual WCAG review. Current 21 approved palette pairings and 30 rendered text pairs are representative checks, not certification.
- [ ] Recheck 320/390/768/1440 widths, browser zoom, orientation and touch on physical devices; verify no clipped controls or horizontal overflow.
- [ ] Test WebGL unavailable/context-loss cases, local storage denied, tab backgrounding, device reduced-motion changes, compact/low-power behavior and keyboard operability in supported browsers.

### Performance, security and release hygiene

- [ ] Profile on representative physical low-, mid- and high-tier devices and throttled networks; record frame-time percentiles, GPU/memory/battery behavior and cold-cache resource transfer. Keep software-rendered results separate.
- [ ] Decide whether to further split/optimize the approximately 930 kB shared Three.js runtime; retain lazy-load and Reduced/Off guarantees and do not hide Vite's chunk warning.
- [ ] Run the full build, formatter, Node tests and all browser suites against the exact candidate revision; review all changed files, bundle output, licensing and dependency advisories.
- [ ] Verify production host/CSP/origin, caching, static paths, analytics/privacy, error handling, rollback and release monitoring with the project owner.
- [ ] Confirm no credentials or private data are included, and that the source repository and release artifacts match the reviewed commit.
- [ ] Obtain explicit authorization for any future release from the user; **do not deploy under the current instruction**.

## Open question

Would you like the Matchday phrase **“One model-based verdict”** changed to the neutral alternative previously suggested, or should it remain as-is? No change has been made.
