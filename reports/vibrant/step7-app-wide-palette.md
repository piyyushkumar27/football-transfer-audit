# Step 7 — Apply the vibrant palette across the app

**Status:** completed and validated locally; not deployed.  
**Scope:** existing overview, Value gaps, Twin Finder, January Lab, Matchday, charts, navigation, shared controls and footer. No model outputs, transfer records, or findings were changed.

## What changed

- Imported `vibrant-app.css` after the existing base, editorial, street, findings and methodology styles so the app-wide surface rules are explicit and scoped across the current views.
- Unified panels, tables, cards, filters, form controls, chart tooltips, badges and navigation around the cobalt / orange / off-white palette, with cobalt focus rings, visible keyboard focus and reduced-motion handling retained.
- Migrated chart colors to the shared tokens, gave the spend bars and points series stronger separation, and distinguished the points series with a dashed stroke and dots. Renamed the legend item to **“Recorded spend (fees)”** so it does not imply that unknown fees are known.
- Added a visible, name-labelled key to the Twin Finder radar and a dashed cobalt outline for its second series. Kept the adjacent exact-rate table and the existing radar/cosine caveats.
- Kept pink and yellow where they function as decorative identifiers or strong, legible fills; avoided relying on color alone for the radar-series distinction.
- Kept disabled Matchday controls fully opaque and legible instead of dimming them. Changed the board action/result to yellow with ink text; orange on cobalt is not an acceptable text pairing.
- Changed the footer photo-source link to yellow on the dark footer after rendered contrast testing found its earlier cobalt link color did not pass.

## Contrast review and fixes

- The palette token audit still reports **10 tokens, 100 ordered token-pair combinations, 21 approved pairings and 0 approved-pair failures**. Full results: `contrast_audit.json`.
- Rendered browser QA now checks **29 representative text/surface pairs, 0 failures** across the overview, chart legend, key findings, Value gaps (both gap directions), Matchday actions/headlines, footer and methodology page. Results: `contrast_browser_qa.json`.
- WCAG AA checks use **4.5:1 for normal text**; large text and non-text UI checks use the project’s **3:1** threshold where explicitly classified. These are representative checks, not a claim that every state or every pixel of the application was formally certified.
- Palette restrictions remain in force: orange on cobalt is **1.814:1**, orange on off-white **3.171:1**, and orange on paper **3.523:1**. Thus orange-on-cobalt and orange-on-light are not used for normal-size text. The latter combinations are limited to large text / graphic accents where permitted; yellow on light surfaces remains rejected for text.
- Fixes made in this step: dark-footer photo-source link switched from cobalt to yellow; Matchday action moved from orange to yellow on cobalt; disabled controls no longer rely on low-opacity text for state.

## Validation

- `npm run format` and `npm run format:check --prefix web`: pass.
- `npm test --prefix web`: **22/22 Node tests pass**.
- `npm run build --prefix web`: pass. Vite continues to emit the known **>500 kB chunk warning**; it was not suppressed.
- `python web/scripts/contrast_audit.py`: 0 approved-pair failures.
- Existing browser suites: functional **23**, motion **22**, WOW **32**, street **14**, redesign responsive/keyboard **8**, methodology responsive/keyboard **8** — all pass with no reported page errors.
- Added responsive palette QA: **25 checks pass**, including app views at **320, 390, 768 and 1440 px**, no page-level horizontal overflow, and an opaque disabled Matchday action.
- Chart browser assertions verify the clarified recorded-spend label and dashed points key; Twin Finder screenshots show distinct player names and series styles.
- Current preview screenshots are in `step7-preview/` for visual comparison. Browser-based rendering only; no physical-device performance claim is made.

## Bundle comparison

Minified emitted bytes with deterministic gzip (gzip level 9, mtime 0), compared with the recorded Step 1 baseline:

| Asset | Baseline bytes / gzip | Step 7 bytes / gzip | Change bytes / gzip |
|---|---:|---:|---:|
| Main JS | 474,172 / 154,922 | 485,103 / 158,152 | +10,931 / +3,230 |
| Charts JS | 491,824 / 139,134 | 492,363 / 139,211 | +539 / +77 |
| Shared football geometry JS | 933,516 / 248,195 | 933,516 / 248,196 | 0 / +1 |
| CSS | 84,839 / 17,863 | 112,488 / 22,136 | +27,649 / +4,273 |

This step adds theme CSS; the next Three.js-focused steps will separately investigate splitting heavy 3D modules. The existing large-chunk warning remains visible.

## Scope and next step

- No deployment occurred. No model outputs or analysis data changed.
- Step 7 is a palette/UI pass, not the Three.js refactor or Full/Reduced/Off effects implementation. Continue with the planned 3D module audit in a separate commit, retaining accessible fallbacks and preserving existing interactions.
