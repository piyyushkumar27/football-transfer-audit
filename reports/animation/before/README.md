# Football Transfer Audit — animation-round baseline

**Baseline commit:** `222570a` (the preceding Animation v2 polish is committed; clean-theme work predates it).  
**Captured:** 2026-12-17 local time from a production Vite build/preview.  
**Renderer:** Playwright Chromium headless with software WebGL/SwiftShader, DPR 1. These screenshots and resource numbers are not physical-device performance benchmarks.

## Before screenshots

- `hero-desktop.png` — desktop hero first viewport, capable profile, Full effects.
- `overview-desktop.png` — full overview.
- `overview-mobile-390.png` — full overview at 390 CSS px.
- `value-gaps-desktop.png` — Value gaps.
- `matchday-desktop.png` — Matchday.
- `methodology-desktop.png` — Methodology/caveats.

Hashes and exact byte sizes are in `baseline_manifest.json`. Device widths 320, 390, 768 and 1440 CSS px had no document-level horizontal overflow.

## Baseline bundles and budgets

Exact emitted raw/gzip sizes and desktop resource timing are in `bundle_sizes.json`.

| Asset role | Raw bytes | Gzip bytes |
|---|---:|---:|
| Initial entry JS | 490,173 | 159,729 |
| Initial CSS | 126,336 | 24,387 |
| Charts chunk | 492,363 | 139,213 |
| Shared React Three Fiber/Three runtime | 929,945 | 246,713 |
| Existing FootballScene | 6,904 | 2,581 |
| Existing Matchday/WOW chunk | 30,728 | 11,458 |

Baseline desktop transfer observed 557,062 JS bytes in the existing performance suite. This includes existing chart and hero-scene lazy requests triggered during first view; it is not the entry size. New animation implementation must not increase the entry JS or this initial-route transfer budget. Any new animation modules must be lazy-loaded and should not be fetched until their showpiece is entered/activated. Preserve the existing Vite >500 kB advisory; do not suppress it.

## Performance target and measurement caveat

Target 60 fps for software-rendered animation checks where a stable sample is available. Measure and label the renderer and test conditions. Chromium/SwiftShader results are a software-rendered proxy only: they do not establish physical-device FPS, GPU throughput, thermal behavior, battery use or real-user performance. Report failure to meet the target rather than treating it as verified.

## Scope/guardrails

Keep the cobalt-and-neutral theme, stored analytical values, source attributions and caveats unchanged. Zero-fee and unknown-fee records remain separate; spend is not waste; model value gaps are not causal. Calm analysis sections remain calm. Bold motion is confined to named showpiece zones and must honor Full/Reduced/Off. Decorative motion must not encode meaning. Data-driven visuals must match their source chart exactly and offer a text/table alternative. No deployment.
