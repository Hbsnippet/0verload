# Overload V4 handoff

Work on v4-redesign, based on overnight at 23c0944. Read AGENTS.md, DESIGN.md and STATUS.md first. Keep changes local. No push, merge or deployment. Use Node 24 and npm ci. Never include secrets in notes.

## Current state

V4 is ready for local review. All changes are on the local v4-redesign branch. The public site still uses the previous version. Review docs/review/v4 and run the demo in both themes before any release decision. Ask the owner before pushing because Cloudflare may automatically deploy.

No known blocking regression in the tested flows. Verification used Linux Chromium with simulated phone viewports. Physical touch devices, Firefox, Safari, live AI providers and public deployment were outside this review. Check those platforms before claiming support. See the last entry for results.

## Progress in order

- Started the industrial redesign. Next implement theme and typography, canvas and controls, telemetry, then run browser checks and refine both themes. Keep the simulation intact.

- Theme foundations added. Bundled Inter Variable and replaced hard-coded surfaces with shared color tokens. Typecheck passed. Next refine canvas, telemetry and verify in Chromium.

- Canvas and telemetry first pass built. Added matte routing, segmented utilization, solid icon tiles, a mobile inspector sheet and dot-matrix completed rate. Next review screenshots and tests.

- First browser review caught hidden React Flow ports on phones. Scoped controls to .node-actions, added theme and route regression coverage, calibrated slider and cleaned up the library. All 10 Chromium tests passed against the production bundle, plus 35 unit tests and lint. Next verify preview parity, responsive and accessibility fixes, then repeat all gates.

- Second pass addressed hosted button contrast, keyboard focus, Space toggling disclosures, low-contrast offline labels and 921 px toolbar overflow. Preview and export palettes now follow the editor. Portable smoke and nine hosted tests passed before final integration. Re-run static and hosted suites.

- A new test exposed React Flow intercepting Space. Disabled its redundant pan shortcut and verified keyboard expansion in isolation. Moved the theme stylesheet after telemetry to resolve cascading layout conflicts. Confirmed no document overflow at 320, 360, 390, 921 and 1024 px. Next run all final checks.

## Where to continue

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
