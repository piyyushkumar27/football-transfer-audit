# Step 11 — Performance and effects-mode resource report

**Status:** measured locally; not deployed.  
**Environment:** Playwright Chromium with software WebGL/SwiftShader, using the local Vite preview at 1440 × 1000. Each mode was loaded in a fresh browser context with its saved preference set before the app started. JS resource decoded size and `PerformanceResourceTiming.transferSize` were recorded after `networkidle`; the Full hero scene was allowed to reach its ready state. Detailed reproducible output: `performance_browser.json`; collection script: `web/scripts/performance_smoke.py`.

## Effects-mode initial JavaScript resources

| Mode | Decoded JS bytes | Resource transfer bytes | 3D runtime fetched | Hero Canvas |
|---|---:|---:|---|---:|
| Full | 1,922,156 | 556,101 | Yes | 1 |
| Reduced | 981,512 | 301,133 | No | 0 |
| Off | 981,512 | 301,133 | No | 0 |

In this software-rendered run, Reduced and Off requested **940,644 fewer decoded JS bytes** and **254,968 fewer transferred JS bytes** than Full; the transfer-size difference is **45.8% of this Full run**. This is a local resource-byte comparison, not a claim of 45.8% faster loading or improved real-device performance. The Full desktop state includes the automatically active hero scene and its shared Three.js runtime; the Reduced/Off states do not request `react-three-fiber`, `FootballScene`, `GalaxyScene`, or `CinemaScene` chunks on initial load.

## Scene activation

With Full enabled, resource timing recorded the additional scene modules when activated:

| Interaction | Scene module decoded bytes | Scene module transfer bytes | Other scene module fetched? |
|---|---:|---:|---|
| Enter the 3D Galaxy | 18,282 | 6,313 | No Cinema module |
| Launch Cinema intro | 2,269 | 1,365 | No Galaxy module |

For these two incremental measurements the Full hero had already loaded the shared runtime, so the numbers above are the scene-module request only—not total cold-start cost for the scene. `three_lazy_qa.json` separately verifies module independence in fresh pages.

## Emitted asset baseline comparison

Minified emitted assets; deterministic gzip is level 9 with mtime 0. Step 1 figures are the recorded baseline; current values are from the Step 10 build.

| Asset | Step 1 bytes / gzip | Current bytes / gzip | Change bytes / gzip |
|---|---:|---:|---:|
| Main JS | 474,172 / 154,922 | 486,798 / 158,702 | +12,626 / +3,780 |
| Charts JS | 491,824 / 139,134 | 492,363 / 139,212 | +539 / +78 |
| Three.js shared runtime | 933,516 / 248,195 | 929,945 / 246,712 | −3,571 / −1,483 |
| CSS | 84,839 / 17,863 | 113,535 / 22,308 | +28,696 / +4,445 |
| Hero FootballScene | 6,822 / 2,537 | 6,904 / 2,580 | +82 / +43 |
| GalaxyScene | combined in ExperienceScenes | 18,282 / 5,985 | separated |
| CinemaScene | combined in ExperienceScenes | 2,269 / 1,062 | separated |

The Step 9 split separates scene code without removing the shared engine. The latter remains approximately **930 kB raw / 247 kB deterministic gzip**. Vite continues to warn about chunks above 500 kB; this warning is not hidden. The CSS increase includes the app-wide palette and effects-mode UI.

## Limits and interpretation

- Chromium here is a software-rendered sandbox, not a phone or desktop hardware benchmark. No real-device frame rate, GPU load, battery consumption, or memory result is claimed.
- `transferSize` is the browser's local resource-timing measurement, including response overhead; it is not the same method as deterministic gzip bundle sizes.
- No throttled network, CPU profile, frame-time percentile or physical-device comparison was run. Use these results for relative emitted-resource and lazy-loading verification only.
- Existing frame-loop safeguards (visibility, pause, reduced mode, compact DPR, low-power preference and Canvas fallbacks) were preserved and are covered by motion/WOW/browser tests.

## Reproducible checks

`python web/scripts/performance_smoke.py` writes `performance_browser.json`. The project validation run also passed 26 Node tests, all existing browser suites, 25 responsive checks, 2 isolated lazy-scene checks, 10 effects-mode checks and 30 rendered contrast pairs with zero failures. No deployment occurred.
