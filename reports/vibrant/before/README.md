# Vibrancy work — baseline (before)

Captured from the existing `ea5ba17` street-football theme before any credibility or palette revisions. Screenshots use Chromium with reduced motion enabled; these represent browser snapshots, not device-performance measurements.

## Screenshots
- `390.png` — full page at 390 CSS px
- `768.png` — full page at 768 CSS px
- `1440.png` — full page at 1440 CSS px

All three baseline viewport checks reported no document-level horizontal overflow. Detailed baseline QA reports and existing suite outcomes are alongside these captures.

## Production bundle baseline
Measured from the Vite production output after a clean production build. `bundle_sizes.json` records each emitted asset's exact byte size and reproducible gzip size (gzip level 9, mtime fixed to zero). Key JavaScript assets:

| Asset role | Bytes | Gzip bytes |
|---|---:|---:|
| Main entry | 474,172 | 154,922 |
| Charts | 491,824 | 139,134 |
| Shared Three.js / football geometry chunk | 933,516 | 248,195 |
| Football scene | 6,822 | 2,537 |
| Experience scenes | 20,333 | 6,563 |
| Matchday / WOW | 31,349 | 11,499 |
| CSS | 84,839 | 17,863 |

The Three.js shared chunk is an existing large lazy chunk and produces Vite's >500 kB advisory. See all emitted assets in `bundle_sizes.json`. Gzip figures above use the included deterministic script method; Vite's build summary uses a different gzip configuration and may differ slightly.

## Baseline validation
- Production build: passed (known large-chunk warning).
- Prettier check: passed.
- Node tests: 19 passed.
- Browser functional: 17 passed.
- Browser motion: 22 passed.
- Matchday/WOW: 32 passed.
- Street theme: 14 passed.
- Portrait deck/kick: 7 passed.
- Browser suites use software-rendered Chromium. They are not physical-device performance or accessibility certification.

No source implementation or analytical result was changed in this baseline step. No deployment was performed.
