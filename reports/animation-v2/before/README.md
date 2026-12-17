# Animation v2 — clean-theme baseline

**Baseline commit:** `b5d74bd` (`Normalize clean cobalt and neutral theme`)  
**Captured:** 2026-12-17 local time  
**Build:** Vite production build; Vite preview at 1440 × 1000 unless noted  
**Screenshot environment:** Playwright Python 1.63.0, Chromium 153.0.8010.12, headless, DPR 1. Screenshots represent Chromium output, not physical-device performance.

This is the post-theme, pre-Animation-v2 baseline. No Animation-v2 implementation is included in these captures. `baseline-manifest.json` records screenshot hashes, exact emitted asset sizes and responsive overflow measurements. `software-rendered-resources.json` records JS resource timing with SwiftShader.

## Baseline screenshots

- `hero-desktop.png` — first viewport, default Full effects; current hero, portrait deck and visible scene controls.
- `overview-desktop.png` — full overview page.
- `overview-mobile-390.png` — full overview page at 390 CSS px.
- `value-gaps-desktop.png` — Value gaps tab.
- `matchday-desktop.png` — Matchday interactive editor.
- `methodology-desktop.png` — methodology page.

Viewport overflow was measured at **320, 390, 768 and 1440 CSS px**; all reported no document-level horizontal overflow. Full results are in the manifest.

## Emitted production bundle baseline

Minified assets from the clean-theme production build. Raw bytes and deterministic gzip bytes are recorded in `baseline-manifest.json` (gzip with `mtime=0`). Dynamic chunks are included rather than excluded from the accounting.

| Asset role | Raw bytes | Gzip bytes |
|---|---:|---:|
| Main entry JS | 486,798 | 158,696 |
| Charts JS | 492,363 | 139,210 |
| Shared React Three Fiber / Three runtime | 929,945 | 246,712 |
| FootballScene | 6,904 | 2,577 |
| footballGeometry | 1,593 | 824 |
| GalaxyScene | 18,282 | 5,983 |
| CinemaScene | 2,269 | 1,059 |
| Matchday / WOW | 31,197 | 11,460 |
| CSS | 120,462 | 23,410 |

Vite continues to emit its advisory for chunks above 500 kB; this baseline does not hide or claim to solve that warning.

## Browser resource baseline

Local resource timing, Chromium + software WebGL/SwiftShader, freshly loaded browser contexts:

| Existing effects mode | Decoded JS | Transferred JS | Shared 3D runtime requested |
|---|---:|---:|---|
| Full | 1,922,156 B | 556,088 B | Yes |
| Reduced | 981,512 B | 301,125 B | No |
| Off | 981,512 B | 301,125 B | No |

These are resource-byte measurements, not load-speed, frame-rate, memory, GPU, battery or physical-device benchmarks. The 13-byte transfer difference from the earlier local report is ordinary per-run response-accounting variation; decoded emitted bundle sizes are unchanged.

## Working bundle budgets for Animation v2

The following are engineering guardrails derived from the measured baseline, not pre-existing user-specified limits. Keep the unchanged Vite warning visible. Revisit only if a required feature cannot meet a limit and the exception is documented with measured evidence.

- Main entry: at most **536,000 raw bytes / 175,000 gzip bytes** (+10% allowance from baseline).
- Charts chunk: at most **510,000 raw / 145,000 gzip bytes**; do not add chart data or change chart values as part of motion work.
- CSS: at most **132,500 raw / 26,000 gzip bytes** (+10% allowance).
- Shared 3D runtime: do not increase beyond **939,245 raw bytes** (+1%); do not make it newly eager for Reduced/Off or reduced-motion users.
- New scene-specific animation modules: target **≤35,000 raw / ≤12,000 gzip bytes each**, excluding the existing shared runtime; do not fetch unrelated scenes on activation.
- Default Full-mode JS transfer: target **≤584,000 bytes** (+5% from this run). Motion Off and system reduced-motion: target **≤316,200 bytes** (+5%); verify that decorative scene resources remain unrequested.

Measure raw and gzip output on each build and compare the actual resource timing; budgets are not claims that gzip sizes equal browser transfer sizes.

## Baseline validation

After theme normalization and before this baseline capture:

- Contrast audit: 21 approved pairings passed; browser contrast suite checked 30 rendered pairs with no failures.
- Node suite: **26 passed**.
- Browser functional/responsive smoke suite: **23 passed**, no uncaught page errors.
- Responsive checks in this baseline: 320, 390, 768 and 1440 CSS px; no page-level overflow.
- Prettier format and check: passed.
- Production build: passed; existing >500 kB chunk advisory remains.

No app data, labels, analytical results or caveats were changed during theme normalization or baseline capture. No deployment occurred.
