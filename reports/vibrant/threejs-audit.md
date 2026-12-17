# Step 8 — Three.js audit and capability-probe refactor

**Status:** completed and validated locally; not deployed.  
**Scope:** read-only audit of scene loading, frame policy, WebGL failure handling and GPU resource lifetime; one focused refactor to share WebGL2 capability detection. No model outputs, analysis data, or 3D visuals were changed.

## Audit findings

### Loading and emitted bundle

- The hero imports `FootballScene` using `React.lazy`; its Three.js scene is mounted only when opted in, in view, motion-eligible and WebGL2-capable.
- Matchday imports `Wow` at the Matchday view boundary. Galaxy and Cinema are then separately lazy component exports from `ExperienceScenes`, but both currently resolve to the same `ExperienceScenes` module chunk.
- In the production output, the initial app JS remains separate from the Three.js shared chunk. The scene entry chunks are `FootballScene` (**6.82 kB / 2.54 kB gzip**) and `ExperienceScenes` (**20.33 kB / 6.56 kB gzip**). The shared `footballGeometry` chunk, which contains the common Three.js runtime/dependency graph, is **933.52 kB / 250.71 kB gzip**. Vite's existing >500 kB warning is therefore still justified and remains visible.
- Existing reduced-motion browser checks assert that the 3D shared and ExperienceScenes chunks are not requested by the reduced-motion Matchday flow. Galaxy retains an explicit opt-in control; the hero has its existing 3D toggle. The 2D route map and static pitch remain fallbacks.

### Runtime policy and resource lifetime

- Hero graphics policy already gates Canvas creation for reduced motion, chooses compact DPR/geometry on small displays, uses demand rendering while paused/offscreen, and disables floating on compact devices. Visibility and document-hidden state also gate activity.
- Galaxy pauses its comet loop when hidden or paused. Cinema is an explicitly launched, short, skippable scene; reduced-motion uses the static alternative.
- Audited custom allocations have cleanup paths: ball panel and seam geometries in `FootballScene`, field line geometry in `Ground`, and Galaxy/Cinema line and curved-panel geometries in `ExperienceScenes` are disposed by effect cleanups. Declarative Three/R3F primitives are left to the renderer's unmount lifecycle. No blanket disposal change was made because that would risk disposing shared assets or double-disposing renderer-owned objects.
- Scene boundaries and WebGL context-loss fallbacks are present. Galaxy keeps its 2D route map; the hero keeps its static pitch; Cinema keeps a lightweight static intro.

## Refactor

The hero and Matchday had separate WebGL2 probes, each creating and immediately losing a temporary context. Replaced them with `webgl-support.js`, which shares a cached probe and releases its temporary context through `WEBGL_lose_context`. Both existing feature entry points now call the same capability helper. Added focused Node coverage for successful detection/context release, missing WebGL2, and thrown browser/canvas errors.

During validation, the first browser run exposed one stale call site in Cinema that still referenced the removed local probe. It was updated to the shared helper; the full WOW browser suite then passed, including the 3D cinematic and no-WebGL fallback. No test was weakened or removed.

## Validation

- Formatting and formatter check: pass.
- `npm test --prefix web`: **24/24 Node tests pass**, including 2 new WebGL probe tests.
- Production build: pass; known >500 kB chunk warning remains.
- Existing browser suites after the final build: functional **23**, motion **22**, WOW **32**, street **14**, redesign responsive/keyboard **8**, methodology responsive/keyboard **8**; app-wide palette responsive **25**; rendered contrast **29 pairs / 0 failures**.
- WOW suite includes the no-WebGL fallback and checks reduced-motion routes do not request the shared 3D chunks. No page errors reported.
- Browser tests use software-rendered Chromium/WebGL. These results are not physical-device performance benchmarks.

## Performance/bundle note

Compared with Step 7, the shared Three.js geometry chunk is unchanged at **933,516 bytes / 248,196 deterministic-gzip bytes**. The shared-probe refactor is not presented as a performance optimization; its benefit is one tested, consistent context-capability/failure path. The `Wow` chunk is **31,175 bytes / 11,421 deterministic-gzip bytes** and initial JS is **485,143 / 158,187**. The next step can split Galaxy and Cinema module code so selecting one does not fetch the other scene's component code, while leaving the shared engine cached and dynamically requested only when a 3D scene is actually activated.
