# Overnight release checklist

Local branch `overnight` from V1 `baeace3`. No push, merge, deployment or provider calls.

| Area | State | Evidence |
| --- | --- | --- |
| V1 baseline | Verified | Node 24, npm ci, typecheck, lint, 7 unit and 6 clean production browser tests. Initial stale Vite 504 resolved by isolated production preview. |
| Library, card details, edge hover and packet rendering | Verified | docs/review, drag/invalid route and 2× DPR zoom tests |
| Responsive inspector, phone placement, keyboard and focus | Verified | Playwright at 390, 1366, 1440 and 1920 widths, touch and Escape smoke check |
| Visual refinement | Implemented | Pass 1 icon hierarchy and mobile dismissal. Pass 2 corrected phone clipping, hover selection reset and drag/inspector interference. |
| Transport, telemetry and replay | Verified | Real 12k / 100k / 60k / 100k completions, equal three-second comparisons and restoration |
| Migration and share links | Verified | Migration, invalid fragment, preview, round trip and preservation tests |
| Full graph export | Verified | PNG, SVG and JSON downloads, escaped labels |
| Scenario gallery | Verified | Search, preview, fault and fork |
| DNS, CDN, gateway | Verified | src/engine/v2.test.ts |
| Limiter, breaker, read retries | Verified | Burst, probe, recovery, accounting and budget tests |
| Autoscaling | Verified | Engine bounds and inspector settings tests |
| Replicas, shards, Kafka | Verified | Routing, skew, expiry and dispatch tests. Model limits in docs/engine-v2.md |
| Regions and sample costs | Verified | Matrix, outage, pricing and reload browser test |
| Challenges and interview | Verified | Five winning and failing fixtures, hidden hint and timer workflow |
| Practice scoring | Verified | Frozen inputs, endpoint checks, zero success and weights |
| Incident and postmortem | Verified | Trigger, impact and recovery in learning workflow |
| Offline advisor | Verified | Isolated comparison, apply and undo |
| Classroom files | Verified | Local assignment round trip and result download |
| Hosted rooms | Verified locally | Node service tests plus two browser contexts, revision conflict and revocation |
| Template exchange | Verified in browser and service | Publication, attribution, version, search, permissions and moderation tests |
| Hosted classroom | Verified in browser and service | Private submission and role isolation tests |
| AI adapter | Offline contract verified, external verification pending | Disabled by default. No credentials configured or provider requests made. |
| Final static gates | Verified | Typecheck, lint, 35 Vitest tests, production build and 9 Playwright tests passed. Dependency directive warnings during bundling. |

Review media is in [docs/review](docs/review/README.md). See server/README.md for optional private configuration. Cross-browser, physical device, live provider and deployment testing remain outside this run.

## Follow-up audit from 8f894a4

- Hosted exchange and classroom verified in two Chromium contexts with ephemeral identities. Added coverage in server/browser.test.mjs.
- AI adapter verified offline with intercepted fetch responses, including invalid output and unsupported diagnoses. Live provider remains untested.
- DNS with database roles fixed. A new regression reproduced cross-region reads before TTL expiry and passed after restricting role routing to selected destinations.
- Both production builds passed. Nine static Chromium and nine hosted tests passed, including remote cursor visibility. Firefox and WebKit downloads were denied by the cloud network (HTTP 403).
- Sustained load verified · 49,360,980 generated requests balanced across 1,237 observed snapshots. One worker during simulation and zero after navigation. See [raw samples](docs/review/soak.jsonl) and the rounding analysis in the review notes.
- Next external verification · use a runner with Playwright Firefox and WebKit binaries and physical devices. Keep the provider disabled unless separately authorized.

## V4 design brief

Recorded the owner’s references and preferences in [DESIGN.md](DESIGN.md) and linked the brief from AGENTS.md. Verified Linear’s public Inter Variable preload. Theme implementation, motion and visual review remain pending. No runtime changes.

- Theme foundations added. Bundled Inter Variable and replaced hard-coded surfaces with shared color tokens. Typecheck passed. Next refine canvas, telemetry and verify in Chromium.

- Canvas and telemetry first pass built. Added matte routing, segmented utilization, solid icon tiles, a mobile inspector sheet and dot-matrix completed rate. Next review screenshots and tests.

- First browser review caught hidden React Flow ports on phones. Scoped controls to .node-actions, added theme and route regression coverage, calibrated slider and cleaned up the library. All 10 Chromium tests passed against the production bundle, plus 35 unit tests and lint. Next verify preview parity, responsive and accessibility fixes, then repeat all gates.

- Second pass addressed hosted button contrast, keyboard focus, Space toggling disclosures, low-contrast offline labels and 921 px toolbar overflow. Preview and export palettes now follow the editor. Portable smoke and nine hosted tests passed before final integration. Re-run static and hosted suites.

- A new test exposed React Flow intercepting Space. Disabled its redundant pan shortcut and verified keyboard expansion in isolation. Moved the theme stylesheet after telemetry to resolve cascading layout conflicts. Confirmed no document overflow at 320, 360, 390, 921 and 1024 px. Next run all final checks.

- Final integration passed typecheck, ESLint, 35 Vitest tests, 11 Chromium tests against the static production bundle and 9 optional hosted tests. Static and hosted builds passed with dependency directive warnings. Confirmed hosted sign-in contrast in Chromium, reviewed both themes at four viewport sizes, and observed 100,000 simulated requests/s completed with zero backlog after cache recovery. Saved representative screenshots in docs/review/v4. Remaining work is packaging.

- Packaged the redesign from 48342fb with the 23-second Chromium demo in docs/review/v4/demo.mp4. Verified the H.264 stream and inspected decoded frames of baseline, overload, theme switch and recovery. No push, merge or deploy. Next open the demo for owner review. If continuing from a downloaded source archive, use the bundled handoff and run npm ci first.

- V4.1 visual pass on v4-redesign. Added a camera-aligned dot grid, 14 isometric SVG module marks, new inspector and card styling, undo and redo controls, zoom readout, telemetry and export grids. Production build passed. Next inspect both themes and run regression checks.

- V4.1 review found crowded mobile dots and a transform affecting port alignment. Adjusted spacing and entrance animation. Added keyboard-accessible metric history with a pinned time window. Build and lint passed. Next run new tests and inspect current screenshots.

- V4.1 final checks passed. TypeScript, lint, 35 unit tests, 13 production Chromium tests, 9 hosted tests and both builds. Bundler issued dependency directive warnings. Checked chart history and undo/redo at 320, 390, 921 and 1440 px without overflow. Compared light and dark screenshots at 390, 1366, 1440 and 1920 px. Updated DESIGN.md and README. Next verify demo recording and package.

- V4.1 ready for owner review. Verified decoded frames from the 1440 × 810 H.264 recording in docs/review/v4/demo.mp4 including the historical error peak at 21.5 seconds. No push, merge or deployment. Next review the recording and check physical devices or additional browsers if available.

- V4.2 first build passed. Added slate dark surfaces and rounded orthogonal connectors with length-based dash sampling. Next inspect branch joints, high-DPI alignment and reduced motion.

- V4.2 focused Chromium checks passed for high-DPI packet alignment, phone ports and drag-to-connect. Live speed changes now advance the previous dash position. Reduced motion and pause show arrows. Offline links use dashed strokes. Next finish full suite and recording.

- V4.2 ready for review in docs/review/v4 with refreshed screenshots and a 24s recording. Lint, type checks, static and hosted builds, 35 unit tests, 9 backend tests and 13 Chromium workflows passed. Review both themes and check other browsers before release. No push, merge or deployment.

- V4.3 changed Spike to a transient five-second worker override so pause, reset and autosave preserve baseline demand. Pending browser regression checks and incident UI.

- V4.3 added a pressure shortcut and five replay stages. Chromium screenshots showed a collision with the first node on phones and short landscape screens. Moved progress to unused mobile toolbar space and hid it on short wide screens. Pending second visual pass and full verification.

- V4.3 ready for local review. Typecheck, lint, static and hosted builds, 35 unit tests, 9 backend tests and 15 Chromium workflows passed. Confirmed 100k simulated rps with zero errors after cache recovery in the default read-only workload. Second replay pass checked 390×844, 844×390, 768×1024 and 1366×768. Video excerpt and screenshots in docs/review/v4. Next verify Safari, Firefox and physical phones. No push or deployment.

- V4.4 first pass changed both surface palettes, reduced dot size and consolidated mobile workspace actions into a labeled menu. Pending touch navigation checks, grid spacing and editing workflows.

- V4.4 touch check passed in development on Chromium for selecting all five nodes, connecting and undoing, adding a Worker, opening Scenarios and all five metrics. First visual pass caught stale selection on add and zoom overlap. Updated selection, phone duplication and fit control placement. Production preview had a stale Vite lock. Restarted it with bypass-lock and will rerun checks.

- V4.4 final production rerun passed 17 Chromium tests including touch selection, duplication, tap-to-connect, Fit, undo, new-node selection, removal, workspace menu and all five dashboard signals. TypeScript, lint, static and hosted builds, 35 unit tests and 9 server tests passed. Reviewed 320, 360, 390, 430, 700, 844, 1366, 1440 and 1920 px widths. Mobile walkthrough in docs/review/v4/mobile.mp4. Next review physical iOS and Android devices, Safari and Firefox. No push, merge or deployment.
