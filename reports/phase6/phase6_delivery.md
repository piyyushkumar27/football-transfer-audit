# Phase 6 — 3D and motion

## Shipped
- React Three Fiber canvas with a floating, slowly rotating football above a neon ring.
- Procedural football geometry: truncate an icosahedron into 12 pentagons and 20
  hexagons; project curved black patches and seam lines onto a sphere.
- Drag to rotate; keyboard-operable left/right/reset controls; pause/resume and 3D off.
- drei Grid provides the pitch floor. Lighting and layered ring meshes provide glow;
  no downloaded HDR environment, GLTF, texture pack or post-processing bloom.
- Framer Motion scroll reveals and positional layout transitions; short tab fades.
- KPI values count up on first entry and interpolate after season changes. Accessible
  final values are present immediately without announcing every animation frame.
- Recharts bars/lines/radars animate on first entry and data changes.
- Value-gap player cards flip in CSS 3D to their dated input audit. Reverse controls,
  inert/aria-hidden inactive faces, focus transfer and Escape support are included.
- Subtle border/glow hover states. No statistical outputs or source records changed.

## Progressive enhancement / performance
- FootballScene is a dynamic import, loaded only after the visible hero requests 3D.
- Mobile/tablet (<=768px) starts static. Opt-in uses DPR 1, 24-segment base geometry,
  fewer patch subdivisions, no antialiasing, no autonomous float/spin, demand rendering.
- Desktop uses DPR 1.5 and 48-segment base geometry. Continuous rendering is limited
  to visible, unpaused scenes. Offscreen and hidden documents use demand mode.
- Disabling 3D unmounts the canvas. Unmount disposes procedural geometry; R3F disposes
  declarative scene resources. WebGL context loss falls back to the static artwork.
- Reduced motion prevents canvas import/rendering, skips count tweens, chart drawing,
  scroll transforms and 3D flips; input details switch instantly. CSS also disables
  transition/animation effects. No reduced-motion override button is provided.

### Bundle observations (Vite build, approximate gzip)
- Main JS: 149 KB; charts: 140 KB; lazy FootballScene: 252 KB (939 KB minified).
- Vite emits a >500 KB warning for the optional 3D chunk. This is acknowledged,
  not hidden. The reduced-motion/mobile-default paths do not request that chunk.
- This is not a real-phone FPS, battery, Lighthouse or Core Web Vitals benchmark.
  Physical-device profiling remains useful before public deployment.

## Tests actually run
- 22 Python tests passed: all data/model/export checks remain unchanged.
- 11 frontend tests passed: prior six plus five motion-policy/geometry tests.
- 17 core browser checks passed against the production build.
- 22 extra motion checks passed in Chromium (software WebGL for 3D): actual rendered
  pixel changes after keyboard rotation and pointer drag, pause/resume, hidden/offscreen
  demand mode, exact KPI endpoints after animation/filtering, real 180-degree card
  transforms, focus/Escape, canvas disposal, forced context loss, reduced-motion
  chunk avoidance, mobile opt-in/DPR and no-WebGL fallback.
- No uncaught JavaScript exceptions in those flows. Not a full accessibility audit
  or a guarantee of identical GPU behavior on every device.

Check lists: functional_qa.json and motion_qa.json.

## Files, simply
- `HeroVisual.jsx`: decides whether 3D should load; keeps a static fallback and controls.
- `FootballScene.jsx`: canvas, lighting, ground/ring, pointer handlers and render loop.
- `footballGeometry.js`: makes the football panels mathematically, with no asset download.
- `Motion.jsx`: shared card reveal, accessible counter and two-sided player card.
- `motion-policy.js`: pure, testable reduced-motion/mobile/render policy.
- `Charts.jsx`: chart animation respects preferences and first viewport entry.

## Run
```bash
cd web
npm ci
npm run dev
npm test
npm run build
```

Optional browser QA with a production preview running on port 5173:
```bash
python web/scripts/motion_smoke.py
```
The existing core smoke script accepts `QA_REPORT` to write a phase-specific report.

Phase 7 wow features and Phase 8 deployment have not started.
