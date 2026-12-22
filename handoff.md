# Overload V4 handoff

Work on v4-redesign, based on overnight at 23c0944. Read AGENTS.md, DESIGN.md and STATUS.md first. Keep changes local. No push, merge or deployment. Use Node 24 and npm ci. Never include secrets in notes.

## Current state

V4.4 is ready for local review. All changes are on the local v4-redesign branch. The public site still uses the previous version. Review docs/review/v4 and run the demo in both themes before any release decision. Ask the owner before pushing because Cloudflare may automatically deploy.

No known blocking regression in the tested flows. Verification used Linux Chromium with simulated phone viewports. Physical touch devices, Firefox, Safari, live AI providers and public deployment were outside this review. Check those platforms before claiming support. See the last entry for results.

## Progress in order

- Started the industrial redesign. Next implement theme and typography, canvas and controls, telemetry, then run browser checks and refine both themes. Keep the simulation intact.

- Theme foundations added. Bundled Inter Variable and replaced hard-coded surfaces with shared color tokens. Typecheck passed. Next refine canvas, telemetry and verify in Chromium.

- Canvas and telemetry first pass built. Added matte routing, segmented utilization, solid icon tiles, a mobile inspector sheet and dot-matrix completed rate. Next review screenshots and tests.

- First browser review caught hidden React Flow ports on phones. Scoped controls to .node-actions, added theme and route regression coverage, calibrated slider and cleaned up the library. All 10 Chromium tests passed against the production bundle, plus 35 unit tests and lint. Next verify preview parity, responsive and accessibility fixes, then repeat all gates.

- Second pass addressed hosted button contrast, keyboard focus, Space toggling disclosures, low-contrast offline labels and 921 px toolbar overflow. Preview and export palettes now follow the editor. Portable smoke and nine hosted tests passed before final integration. Re-run static and hosted suites.

- A new test exposed React Flow intercepting Space. Disabled its redundant pan shortcut and verified keyboard expansion in isolation. Moved the theme stylesheet after telemetry to resolve cascading layout conflicts. Confirmed no document overflow at 320, 360, 390, 921 and 1024 px. Next run all final checks.

## Where to continue

- The V4.1 grid is in src/components/CanvasGrid.tsx. Its pitch adapts to zoom. Preview and export grids live in src/portable/render.ts. Keep these visually consistent.
- src/components/ModuleMark.tsx holds 14 SVG illustrations shared by the palette, inspector and nodes. Avoid transforms on the node wrapper during initial measurement so the ports align.
- The Detail component in src/components/Telemetry.tsx holds the captured sample window as live data advances. Preserve the immutable history updates in src/stores/index.ts.

- The visual brief is in DESIGN.md. The theme is set in src/components/Theme.tsx and stored locally under overload.theme. Keep src/industrial.css last in src/main.tsx so responsive overrides follow the telemetry rules.
- src/components/Nodes.tsx and src/renderer/Flow.tsx control cards and particles. The React Flow handles also use the nodrag class. Hide only node-actions at small sizes. Phone users can tap a card for full controls.
- src/components/Telemetry.tsx draws the throughput history and shares the time cursor across charts. src/portable/render.ts has explicit colors since standalone SVG files cannot inherit CSS.
- Use npm run dev locally. Run the checks below from the repository root. Start the preview in a separate terminal.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx vite preview --host 127.0.0.1 --port 4712 --strictPort
```

```sh
PREVIEW_URL=http://127.0.0.1:4712 npm run test:e2e -- --workers=2
hosted_dir=$(mktemp -d)
VITE_HOSTED=1 npx vite build --outDir "$hosted_dir"
TEST_DIST="$hosted_dir" node --test server/*.test.mjs
```

Use Chromium at /usr/bin/chromium or run npx playwright install chromium. Test identities are ephemeral. Keep the optional service private.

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
