# Phase 5 — Core dashboard delivery

## Delivered
React 19 + Vite + Recharts, styled with a dark/neon-green premium sports identity.
No invented player portraits, club badges or findings. The pitch illustration is a
static SVG; 3D and animated effects are deferred to Phase 6.

### Club audit
- Real recorded fees, movements, missing-fee coverage and spend/points correlation.
- All-season or individual-season filters; 37 clubs across 280 club-seasons.
- Club report cards, top-seven spending chart and full club spending/points history.
- Expandable exact-value tables; explicit empty state for clubs absent in a season.

### Value gaps
- 384 calendar-2025 PL movement records: 116 scored, 268 unscored.
- Search, buying-club and gap-direction filters; expandable dated source inputs.
- Unknown and zero fees never silently receive scores.
- 'Steals/scams' is interpreted as a limited model-value-gap comparison, not fraud
  or a post-transfer waste ranking.

### Twins
- Lazy-fetched January 2025 pool of 4,146 players.
- Search any player in the pool, choose one of five neighbours, compare exact rates.
- Browser cosine output matches the Python reference.
- Radar is explicitly pair-normalized for visualization; actual matching uses
  standardized population statistics. Similarity is not probability.

### January lab
- 4,102 dated profiles with valid age, 900 observed minutes and a positive prior
  valuation no older than 365 days.
- Filters: prior estimated-valuation ceiling, maximum age and player name.
- Sort: model-estimated uplift over earlier valuation, in EUR—not future returns.
- Save a watchlist across tab navigation and download CSV; string fields are quoted
  correctly and formula-like names are neutralized for spreadsheet safety.
- Historical 2025 snapshot, not current 2027 advice. No asking prices, positions,
  availability, wages or contract certainty is asserted.

## Architecture, simply
Python freezes the verified data into JSON. React reads it and stores filter state.
Small pure functions handle totals, searching, similarity and CSV output. Recharts
renders chart components loaded as a separate chunk. No backend server is required
for the published dashboard. Twin JSON is requested only when its view opens.

## Validation
- 22 Python tests passed across all phases.
- 6 frontend Node tests passed.
- Vite production build and Prettier formatting check passed. Browser checks ran
  against the production preview, not just the development server.
- 17 browser smoke checks passed: desktop, 768px tablet and 390px mobile; no
  page-level horizontal overflow; no uncaught JavaScript errors. The complete
  check list is in browser_qa.json.
- Browser flow exercised season/club changes, a non-participating club, value-gap
  search/details, unscored states, twin search/comparison, January filters and
  empty states, watchlist persistence, CSV download and visible methodology.

Responsive chart orientation avoids overlapping mobile club labels. Native input
labels, focus styles, reduced-motion rules and exact-value table alternatives are
included. This is a smoke test, not an independent accessibility or security audit.

## Reproduce
The portable ZIP includes static dashboard data and a lockfile. It excludes large
Python raw/processed datasets, Git history, node_modules and generated dist assets.

```bash
cd web
npm ci
npm run dev
```

For production: `npm run build` then `npm run preview`. To refresh static data from
Python outputs: `python src/export_dashboard.py` from the project root.

## Not started
Phase 6 (3D/animation), Phase 7 (wow features), Phase 8 (final findings README/deployment).
