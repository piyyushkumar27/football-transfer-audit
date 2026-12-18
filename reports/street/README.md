# Street-football theme revision

The application keeps its data, findings, charts and caveats intact while replacing the ivory/copper visual treatment with the user-selected street-football energy: cobalt, orange and off-white; oversized condensed kinetic type; sticker cards; and playful transitions.

## Motion and visual details
- Animated ticker, staggered hero entry, spinning accent and gently swaying fee sticker.
- Pointer-responsive stadium-panel tilt with reset on pointer exit.
- Top-of-page reading progress and a global pause/resume control for the added decorative motion.
- High-contrast cobalt club report panel, orange finding card, and charts tuned to the selected palette.
- Retained the existing 3D pitch/ball, portrait deck controls, pause behavior, mobile layout and reduced-motion support. The global FX toggle affects the new decorative motion; the independently controlled 3D scene and portrait deck retain their own controls.
- No player portraits, transfer data or analytical outcomes were fabricated or changed.

## Validation
- Production build and Prettier formatting pass. `npm test`: all 19 Node tests pass.
- Existing browser suites pass: 17 functional, 22 motion and 32 Matchday/WOW checks.
- New street-specific Playwright suite: 14 checks pass. Covers global pause/resume, pointer tilt/reset, scroll progress, desktop overflow, 390/768px mobile widths, reduced motion, visible club-panel contrast and clickable mobile navigation. Results: `street_qa.json`.
- Existing portrait-deck / kick / responsive suite: all 7 checks pass (`photodeck_qa.json`).
- Screenshots: `desktop.png`, `mobile-390.png`, `mobile-768.png`.
- Checks run in software-rendered Chromium and do not represent physical-device performance benchmarks.
- The pre-existing optional Three.js shared chunk warning remains (approximately 934 KB / 251 KB gzip). No deployment was performed.

The portrait rights caveat from `../redesign/README.md` remains applicable. Analytical source data, model outputs, audit findings and caveats are unchanged.
