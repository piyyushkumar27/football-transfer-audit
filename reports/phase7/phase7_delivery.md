# Phase 7 — Matchday / stadium theme

## Visual direction
A floodlit, neon-green stadium identity: self-hosted Barlow Condensed display type,
stronger editorial hierarchy, stadium tiers, light towers, stylized light beams and
stars around the interactive hero football. Fonts are served locally; the original
SIL Open Font License is included in web/public/fonts/OFL.txt. No player photos or
numerical player/analyst ratings were fabricated.

## Priority features and evidence boundaries
1. **You're the director** — EUR 100m budget, three distinct real January-2025 profiles,
   editable proposed fees, budget validation, five heuristic grades, a real PNG result
   card and a copyable URL that restores the squad. Grades compare frozen model values
   against offers, NOT future outcomes. Default offers are earlier market estimates,
   NOT asking prices. Lowering offers mechanically improves grades; acceptance,
   negotiation, wages, contracts, role fit and availability are not modelled.
2. **Meet the analyst** — Piyush's two-sided player card with genuine supplied age and
   degree. All four numerical skill ratings are placeholders. LinkedIn, GitHub, email
   and resume are disabled placeholders until configured in web/src/portfolio.js.
3. **Sign Piyush** — confetti and HERE WE GO! announcement. With a configured valid
   email it opens a draft; with the supplied empty email it shows an honest setup
   notice and does not invent a recipient or send anything. Confetti is omitted in
   reduced-motion mode.
4. **Cinematic intro** — optional, always skippable; never blocks initial access.
   Desktop WebGL camera flies onto a pitch, lights rise, a ball advances and its
   curved panels scatter. Lite/static treatment on mobile, reduced motion or no GL.
   Escape and skip restore focus. The hero stops continuous rendering during intro.
5. **Player battle** — two selectable CSS-3D cards with actual per-90 rates and morphing
   radar polygons. Uses the dated twin pool. Pair-normalized visualization only;
   larger card axes are not necessarily better (especially cards/discipline).
6. **Time machine** — source season slider and optional racing rank playback. Uses
   known recorded fees and historical membership; pauses when offscreen/hidden.
7. **Money rain** — user-triggered decorative notes above a labelled fee-over-model
   counter. NOT a wasted-money counter. Exactly the sum of positive gaps among the
   116 scored 2025 records; this is not a realized financial loss or fraud allegation.
8. **Transfer galaxy** — top ten 2025 destination clubs as selectable planets,
   directional route curves and moving comets. Other clubs are grouped in one hub.
   Exact route table remains available in 2D, mobile and no-WebGL modes.
9. **Scroll story** — three actual findings with a CSS-3D pitch camera treatment.
   Spending leader, correlation and model MAE come from the exported audit. This is
   not a second heavy WebGL camera scene; reduced motion keeps a static composition.

## Galaxy provenance
`src/export_wow.py` groups **384** calendar-2025 incoming PL movements into **33**
routes. Route known fees reconcile to **EUR 4,036,500,000**. The ten destination nodes
plus external/grouped hub are not a claim to cover every global transfer. Self-flows
within the grouped hub are listed but not drawn. Planet sizes are a visual encoding
of known destination fees; the grouped hub has a fixed size. Comet speed is decorative.

## Architecture, simply
`Wow.jsx` contains the experiences. `wow-logic.js` isolates grading, restore validation,
email drafting, race ranking and gap totals. `portfolio.js` holds editable placeholders.
`ExperienceScenes.jsx` is requested only when an optional WebGL experience is opened.
The new exporter adds a small grouped-flow JSON without changing model predictions,
fees, valuations or the source data. No backend or social-sharing service is needed.

## Validation actually performed
- 23 Python tests passed; the new test reconciles galaxy counts, fees and hash to Parquet.
- 19 Node tests passed, including grades, duplicates, invalid/over-budget offers,
  malformed share payloads, safe placeholders and exact flow reconciliation.
- 17 core browser checks + 22 previous motion checks + 32 new wow checks passed.
- New browser checks exercised an actual PNG download, clipboard/share URL restoration,
  all seven Matchday tabs, hiring placeholders, analyst flip, player selection, race
  playback, 3D galaxy, cinematic skip/automatic exit, mobile/reduced-motion layouts,
  engine-chunk avoidance and no-WebGL fallback. No uncaught JS exceptions.
- Vite build and Prettier check passed. Chromium uses software WebGL for these tests;
  no real-phone FPS, battery, Lighthouse or universal GPU-performance claim is made.

## Performance notes
Main JS is about 150 KB gzip; Matchday about 15 KB gzip; the shared 3D engine/geometry
chunk about 251 KB gzip, with small scene-specific chunks. Vite still warns about the
large minified optional engine chunk. It is not hidden or downloaded for reduced-
motion/mobile-default flows. The galaxy is explicitly opt-in; mobile uses its 2D map.

## Reproduce
```bash
# Root; only needed to regenerate grouped flows
python src/export_wow.py

cd web
npm ci
npm test
npm run build
npm run preview -- --port 5173

# Another terminal, root (optional Playwright dependency/browser installed)
python web/scripts/wow_smoke.py
```
Contact setup: edit web/src/portfolio.js. Do not fabricate numeric skills or add a
fake inbox to make the hiring button look complete. No message is sent by this app.

Phase 8 final README/deployment has not started. Share URLs work while the current
preview is available; durable public sharing needs the later deployment.
