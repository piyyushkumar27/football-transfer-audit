# Step 9 — Split Galaxy and Cinema into independent lazy 3D modules

**Status:** completed and validated locally; not deployed.  
**Scope:** split the two Matchday Three.js scenes into distinct React lazy modules. Kept scene interactions, visuals, shared geometry, fallback behavior and data unchanged.

## Change

- Replaced the combined `ExperienceScenes.jsx` module with `GalaxyScene.jsx` and `CinemaScene.jsx`.
- `Wow.jsx` now dynamically imports each scene directly. Choosing Galaxy no longer requires the Cinema component code; launching the cinematic intro no longer requires the Galaxy component code.
- The scene modules continue to share the existing Three.js/R3F runtime and any geometry they actually use. The hero's existing independently lazy `FootballScene` is unchanged.
- Updated reduced-motion browser checks to cover the two new scene chunks. Added `web/scripts/three_lazy_smoke.py`, which opens each scene in a fresh page and verifies the selected module arrives without fetching the other scene module.

## Browser evidence

`three_lazy_qa.json` records both successful isolated activations:

- Galaxy requested `GalaxyScene-DEFBcHGE.js`; no Cinema scene chunk requested.
- Cinema requested `CinemaScene-mmYwfz8z.js`; no Galaxy scene chunk requested.

The hashes are build-specific. The check compares module filename prefixes so it remains reproducible after later builds. Existing reduced-motion WOW checks also pass and assert that the scene chunks and shared 3D dependencies are not requested in reduced-motion flows. The broader WOW suite continues to cover opt-in 3D, the cinematic, and the no-WebGL route-map fallback.

## Bundle comparison

Deterministic gzip uses level 9 and mtime 0, consistent with the previous step's comparison. Minified emitted bytes:

| Asset | Step 8 bytes / gzip | Step 9 bytes / gzip |
|---|---:|---:|
| Combined ExperienceScenes module | 20,333 / 6,564 | removed |
| Galaxy scene module | — | 18,282 / 5,984 |
| Cinema scene module | — | 2,269 / 1,059 |
| Shared Three/R3F runtime chunk | 933,516 / 248,196 | 929,945 / 246,713 |
| footballGeometry module | included in shared chunk | 1,593 / 824 |
| Main JS | 485,143 / 158,187 | 485,217 / 158,234 |

The scene split makes the experience-specific code selectable independently; it does **not** eliminate the large shared 3D runtime. The shared dependency is still about **930 kB raw / 247 kB deterministic gzip**, and the build retains Vite's >500 kB warning. Actual savings for a particular user depend on which scene is activated and what shared runtime the hero has already loaded. These are emitted-bundle measurements, not physical-device performance benchmarks.

## Validation

- Format and format check: pass; production build: pass with the existing large-chunk warning.
- Node tests: **24/24 pass**.
- Existing browser suites after build: functional **23**, motion **22**, WOW **32**, street **14**, redesign responsive/keyboard **8**, methodology responsive/keyboard **8**; vibrant app responsive **25** and rendered contrast **29 pairs / 0 failures** — all pass.
- New isolated lazy-module browser checks: **2/2 pass**.
- No analysis data, model outputs, fee states, findings, or source attribution changed. No deployment occurred.

## Next step

Implement the planned Full / Reduced / Off effects modes as a separate step. Preserve independent scene controls, keyboard access, reduced-motion behavior, no-WebGL fallbacks, and low-power safeguards. Keep performance reporting software-rendered and disclose the remaining shared-runtime chunk.
