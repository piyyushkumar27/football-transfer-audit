# Vibrant palette and WCAG contrast audit

## Central design tokens
Palette source of truth: `web/src/vibrant-tokens.css`. It defines the street-football core plus a small set of supporting accents and surfaces:

| Token | Hex | Role |
|---|---|---|
| `--v-cobalt` | `#2448ed` | Core cobalt |
| `--v-orange` | `#f04f24` | Core orange; darkened slightly after contrast review |
| `--v-offwhite` | `#f3f1e7` | Site background |
| `--v-paper` | `#fffdf4` | Light paper surface |
| `--v-ink` | `#131d37` | High-contrast text/outline |
| `--v-electric-yellow` | `#ffdf3d` | Supporting bright accent |
| `--v-hot-pink` | `#ed3f8e` | Supporting bright accent |
| `--v-mint` | `#30c9a0` | Supporting bright accent |
| `--v-pale-blue` | `#e6eaff` | Supporting surface |
| `--v-body-ink` | `#29334d` | Secondary body text |

## Measured pairings (WCAG relative luminance)
The automated audit computes all 100 ordered foreground/background combinations among the ten tokens. Intended text/UI combinations are explicitly listed in `web/src/vibrant-pairings.json`; the CI-style Node tests enforce every approved pairing. Full values are retained in `contrast_audit.json`. The rendered-browser check samples 21 live UI text/surface pairs; `contrast_browser_qa.json` records all ratios.

Selected approved pairings:

| Foreground on background | Ratio | Minimum applied | Result |
|---|---:|---:|---|
| Ink on off-white | 14.74:1 | 4.5:1 body | Pass |
| Body ink on off-white | 11.07:1 | 4.5:1 body | Pass |
| Cobalt on off-white | 5.75:1 | 4.5:1 body | Pass |
| Off-white on cobalt | 5.75:1 | 4.5:1 body | Pass |
| Ink on orange | 4.65:1 | 4.5:1 body | Pass |
| Ink on electric yellow | 12.61:1 | 4.5:1 body | Pass |
| Ink on hot pink | 4.53:1 | 4.5:1 body | Pass |
| Ink on mint | 7.94:1 | 4.5:1 body | Pass |
| Electric yellow on cobalt | 4.92:1 | 4.5:1 body | Pass |
| Orange fill against off-white | 3.17:1 | 3:1 UI | Pass as a non-text accent only |
| Orange fill against paper | 3.52:1 | 3:1 UI | Pass as a non-text accent only |
| Off-white on orange | 3.52:1 | 3:1 large/UI | Pass only for large text/UI, not body copy |

## Failures and minimal fixes
- Original orange `#ff632e` measured **2.19:1 on cobalt** and **2.62:1 on the site off-white** (2.91:1 on the lighter paper token). It was too weak for small text and below 3:1 for UI accent contrast on the site background. The orange token was adjusted to `#f04f24`: it now measures 3.17:1 against off-white and 4.65:1 for ink text on orange.
- Orange text on cobalt remains prohibited (**1.81:1** with the revised orange). Ticker emphasis uses electric yellow instead (4.92:1); the orange photocards sticker has a light separation ring; the cobalt club-coverage bar uses yellow.
- Yellow text on off-white remains prohibited (**1.17:1**); yellow is used as a fill with dark ink text.
- Off-white text on orange is **3.52:1**: acceptable only for large text/UI; body text on orange uses ink.
- Text selection on orange uses ink, not off-white. Orange status accents have a dark outline. Main body copy on orange surfaces was corrected to ink.

The checker intentionally records failing color combinations so they cannot be mistaken for approved text pairs. No data, chart values, encodings, labels or analytical outputs were changed. Browser and test results are software-rendered and do not constitute physical-device performance benchmarks or a full formal accessibility certification.
