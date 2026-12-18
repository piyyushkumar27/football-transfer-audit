# Editorial redesign

Replaces the dark neon-green interface with ivory paper, midnight ink, copper accents, serif headlines and a scouting-file visual language. Natural grass remains green.

## New visuals and interactions
- Procedural football ground: striped turf, pitch markings, goals, stepped stands, instanced crowd and floodlights.
- Three rotating, perspective-animated player photocards: Haaland, Salah and Saka. Previous/next, individual selection and persistent pause; automatic rotation pauses on hover, offscreen and hidden tabs.
- Real portraits in selected draft, battle and value-gap cards. Missing portraits use initials rather than fabricated photography.
- Kick-off button animates the interactive football. Existing drag/rotate/reset controls remain.
- Mobile and reduced-motion users get manual cards and existing static/opt-in 3D fallbacks.

## Photo rights and provenance
29 third-party portraits were downloaded from the `image_url` fields of the source player dataset. Exact original URLs and SHA-256 checksums are recorded in `portrait_provenance.json` and the public `/data/portraits.json` manifest. Images are illustrative portraits, not evidence of historical appearance or club membership. The dataset's CC0 label must **not** be treated as permission for these photographs: underlying photo rights remain with their owners. Confirm reuse permission or replace/remove these files before public deployment. No image ownership or blanket license is claimed. Attribution/source links appear in the footer.

## Validation
- Production build and formatting pass.
- Existing browser regressions: 17 functional + 22 motion + 32 Matchday checks pass.
- 19 Node unit tests pass.
- Seven additional browser checks cover card pause/resume/manual rotation, kick, desktop overflow and 390/768px reduced-motion layouts. See redesign_qa.json and scripts/redesign_smoke.py.
- Desktop/mobile screenshots retained here. Software-rendered browser checks are not physical-device performance benchmarks.
- Existing optional Three.js shared chunk remains approximately 934 KB (251 KB gzip); this revision does not claim to eliminate the bundle warning.

Analytical source data, model outputs, audit findings and caveats are unchanged. Deployment is not part of this revision.
