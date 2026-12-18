# Step 10 — Full / Reduced / Off effects modes

**Status:** implemented and validated locally; not deployed.  
**Scope:** a persisted, site-wide effects preference with system-motion override, reduced-cost behavior, and an explicit no-effects option. Core content and interactions remain available in all modes.

## Mode behavior

- **Full:** current optional motion and scenes remain available, subject to existing visibility, pause, compact-screen, WebGL and low-power rules. The existing hero/scene-specific pause and enable controls remain.
- **Reduced:** no WebGL canvases, autoplaying scene motion or automatic timeline/photo rotation. Existing content remains visible and interactive; transitions are immediate/reduced. The marquee is paused rather than removed, and static scene/illustration fallbacks remain. Value-gap flip cards still expose their inputs instantly instead of losing the reveal interaction.
- **Off:** inherits Reduced's no-canvas/no-autoplay behavior and additionally stops CSS animation/transition effects, hides decorative ticker progress and orbit/sticker ornaments, and leaves all core text, charts, controls and static pitch art in place.
- A device/browser `prefers-reduced-motion` request overrides Full: the selector shows Reduced, its Full option is disabled with an explanatory accessible description, and Off remains available. The chosen mode is stored locally and restored on reload. When system reduced motion is later removed, a previously saved Full choice can take effect again.
- Existing compact-screen policy still selects lower DPR/on-demand rendering and hides higher-cost optional scenes; the system preference and Off mode prevent Canvas mounting entirely. No hardware performance claim is inferred from viewport size.

## Accessibility and evidence

- Added a labelled native `Effects mode` selector with keyboard navigation and a screen-reader explanation when system preferences block Full. Kept the existing `PAUSE FX` control intact in Full mode; in Reduced/Off it clearly reports its disabled mode while the selector remains operable.
- Added tests for mode normalization, persisted choices, system preference precedence, keyboard selection, full/reduced/off rendering, Reduced-mode input disclosure, disabled Full under OS preference, and 320/390/768/1440 px overflow.
- Added the selector's rendered foreground/background pair to browser contrast QA. The expanded representative check covers **30 pairs with 0 failures**; the token audit still has **21 approved pairings and 0 failures**.
- Preview captures for Full, Reduced and Off at 320, 390 and 1440 px are in `effects-preview/`.

## Validation

- `npm run format` / `npm run format:check --prefix web`: pass.
- `npm test --prefix web`: **26/26 Node tests pass**.
- Production build: pass; known Vite >500 kB shared runtime warning remains.
- Existing browser suites after build: functional **23**, motion **22**, WOW **32**, street **14**, redesign responsive/keyboard **8**, methodology responsive/keyboard **8**; app responsive **25**, independent Three.js lazy loading **2**, effects-mode checks **10**, contrast browser QA **30 pairs / 0 failures**.
- All browser checks use software-rendered Chromium/WebGL; no physical-device performance claim is made.

## Bundle comparison with Step 9

Deterministic gzip (level 9, mtime 0); minified emitted bytes:

| Asset | Step 9 bytes / gzip | Step 10 bytes / gzip | Change bytes / gzip |
|---|---:|---:|---:|
| Main JS | 485,217 / 158,234 | 486,798 / 158,702 | +1,581 / +468 |
| CSS | 112,488 / 22,136 | 113,535 / 22,308 | +1,047 / +172 |
| Shared React Three Fiber / Three runtime | 929,945 / 246,713 | 929,945 / 246,712 | 0 / -1 |
| Galaxy scene module | 18,282 / 5,984 | 18,282 / 5,985 | 0 / +1 |
| Cinema scene module | 2,269 / 1,059 | 2,269 / 1,062 | 0 / +3 |

The effects selector/policy adds small app/CSS overhead; the shared graphics runtime is unchanged. The >500 kB warning remains visible and documented.

## Scope note

No data, model output, transfer analysis, or existing findings changed. No deployment occurred. Continue with browser-level performance documentation and the pre-deployment checklist; report software-rendered measurements separately from physical-device benchmarks.
