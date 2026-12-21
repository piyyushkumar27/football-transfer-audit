# Phase 7 — Matchday / stadium edition

## What it does
Adds optional Matchday experiences: a EUR 100m director sandbox, analyst card, player battle, time machine, transfer galaxy, story and money-under-review visualization. The original data and model outputs are unchanged.

The cinematic intro is **opt-in through “Play the matchday intro”**. It is skippable/dismissible with Escape, uses a lite treatment on mobile/no-WebGL and is static under reduced motion. Initial access to the audit is never gated by the intro.

## Experiences and evidence boundaries
- **The director:** editable proposed fees, budget checking, declared heuristic grades, PNG result card and restoreable share URL. Hypothetical offers are not asking prices; club acceptance is not modelled.
- **Sign Piyush:** contact placeholders remain honest until real details are supplied in `web/src/portfolio.js`; no recipient is invented.
- **Player battle:** dated per-90 cards and a pair-normalized radar, not overall ability ratings.
- **Time machine:** recorded-fee race using historical memberships.
- **Transfer galaxy:** opt-in 3D planets and directed comets; the exact 2D route ledger remains usable on mobile/no-WebGL/reduced-motion paths.
- **Money under review:** above-model fee gaps, not evidence of transfer success, failure or total deal costs.

`src/export_wow.py` publishes a reconciled calendar-2025 route map: **384 movements**, **33 grouped routes** and **EUR 4,036,500,000 in known fees** ([`reports/phase7/export_manifest.json`](../reports/phase7/export_manifest.json)). Ten major destination clubs have individual nodes; other clubs are grouped. No routes are invented.

`web/src/wow-logic.js` contains pure tested game math, share validation, race ranking and gap sums. Share URLs contain only selected player IDs and proposed fees; PNGs are drawn locally. Model grades are not trained sporting-success predictions, and lower offers mechanically improve a grade without establishing acceptance. This is an educational valuation sandbox, not a negotiation simulator or current recruitment advice.

## Validation and provenance
Historical validation and limitations are in [`reports/phase7/phase7_delivery.md`](../reports/phase7/phase7_delivery.md). The editorial visual revision and image-rights caveats are in [`reports/redesign/README.md`](../reports/redesign/README.md). The Barlow Condensed font’s SIL Open Font License is in `web/public/fonts/OFL.txt`; no runtime third-party font request is made. Player-photo credits and licences remain in the media catalogue.

## Run
```bash
python src/export_wow.py
cd web
npm ci
npm test
npm run build
npm run preview -- --port 5173
```
Optional browser QA, with the preview running and Playwright installed:
```bash
python web/scripts/wow_smoke.py
```
