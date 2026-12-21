# Phase 6 — 3D and animation

## What it does
Adds an optional procedural 3D football, pointer/keyboard controls, motion reveals, count-up values, chart transitions and player-card flips. The analytical data, model outputs and exported JSON are unchanged.

## Implementation
`HeroVisual.jsx` lazy-loads `FootballScene.jsx` only for eligible visible scenes. `footballGeometry.js` constructs the football from a truncated icosahedron; React Three Fiber and drei render the scene without downloading a model or HDR asset. Framer Motion and Recharts handle interface motion. Flip controls support keyboard focus transfer and Escape, while final KPI values remain available independently of the visual tween.

## Motion and performance policy
- Phones/tablets start static. Optional 3D uses lower geometry detail, demand-only rendering and no automatic float/spin.
- Desktop rendering is capped and stops when paused, offscreen or hidden.
- Reduced motion stays static, skips animation and does not request the scene chunk.
- No-WebGL and lost-context cases retain the SVG hero and functioning audit. Disabling 3D unmounts the canvas.
- The large optional chunk warning is acknowledged; these are not real-device performance benchmarks.

## Validation and limitations
Historical validation, bundle observations and caveats are recorded in [`reports/phase6/phase6_delivery.md`](../reports/phase6/phase6_delivery.md), with checklists in `functional_qa.json` and `motion_qa.json`. This is not a full accessibility certification or a guarantee of identical GPU behavior on every device.

## Run
```bash
cd web
npm ci
npm test
npm run build
npm run preview -- --port 5173
```
Optional browser QA, with the preview running and Playwright installed:
```bash
python web/scripts/motion_smoke.py
```
