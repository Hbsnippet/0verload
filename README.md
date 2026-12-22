# Overload

A local system design playground. Build an architecture, overload its bottleneck and watch the effect of routing and capacity changes. [V1 brief](OVERLOAD.md) · [Progress](STATUS.md)
![Overload light workspace](docs/review/v4/light.png)

## V4.4 workspace

On wide canvases, select the live reading in the upper right to inspect the service under pressure. It prioritizes dropped attempts per second, offline nodes, queue depth and current utilization in that order. This is a triage shortcut. An upstream timeout or a downstream outage can explain a local symptom.

**Run demo** walks through baseline traffic, a surge, caching, an API outage and scaling. Each segment follows the simulation clock. Short landscape windows retain the captions and omit the stage bar.

The editor follows your system appearance until you press the sun or moon in the header. A manual choice stays in this browser under `overload.theme`. You can switch during a simulation. Scenario previews, shared diagrams and initial export settings follow the active theme. Override the export background independently in the export dialog.

The dot grid follows the camera in both themes, including focus mode and replay. The zoom percentage resets the view to 100% zoom. Fit brings the whole graph into view. The canvas toolbar includes undo and redo for graph edits.

Select a chart or focus it and press Enter to open [Metric history](docs/review/v4/history.png). This captures the visible time window while the simulation continues. Switch between signals and move the slider with the arrow keys to compare readings at one instant. Press Escape to return to live data.

The dashed line shows demand. The dot matrix below the solid curve shows completed throughput. Hover to read the same instant across charts. Try **Spike** to fill the database queue, or hold demand at 100,000 requests/s and press **Insert cache**. A temporarily higher completion rate as the queue drains reflects work left over from earlier samples.

### Phone controls

At 600 CSS pixels wide or less, the graph runs from top to bottom. [Watch the touch walkthrough](docs/review/v4/mobile.mp4).

- **Add** opens the component library. Tap a component to place it and open its settings.
- **Connect** lets you tap a source and then its destination. Tap Cancel to stop. Invalid links leave the graph unchanged.
- **Edit → Select all nodes** selects the architecture. Open Edit again to duplicate the selection, clear it or remove it. The curved arrow undoes an edit.
- **Dashboard** opens a snapshot of the visible history. Choose demand, completions, estimated p95, error rate or backlog. Move the slider to inspect a sample. Close history to see current values.
- **Timeline** lists incidents. During a demo, **Compare windows** also shows the comparison.
- **Workspace menu** in the upper left contains the project name, scenarios, learning tools, sharing, focus mode and file commands.

Tap an API node to access Kill, Restore and Scale in the inspector. Drag the canvas to pan. Space pauses the simulation when the canvas background has focus. On a library heading, Space opens or closes the section.

[Watch the demo](docs/review/v4/demo.mp4) · [Dark workspace](docs/review/v4/dark.png) · [Phone](docs/review/v4/phone.png) · [Design brief](DESIGN.md) · [Development handoff](handoff.md)


## Run locally

Use Node 24 and npm. From the repository root run `npm ci` and `npm run dev`. Open the URL Vite prints. The app bundles Inter Variable and Geist Mono and simulates everything in a browser worker. No accounts, API keys or external traffic targets are involved.

| Command | Purpose |
| --- | --- |
| npm run typecheck | Strict TypeScript for application and unit tests |
| npm run lint | ESLint for src |
| npm test | Vitest, including the conservation invariant |
| npm run test:e2e | Playwright in Chromium, starts Vite if needed |
| npm run build | Type check and bundle into dist |

Playwright uses /usr/bin/chromium when installed. Otherwise run `npx playwright install chromium` first.

## Explore V2 and V3

[Release brief](Overload-V2-V3.md) · [Recorded replay](docs/review/demo.mp4) · [Engine field guide](docs/engine-v2.md) · [Optional service](server/README.md)

- **Scenarios** previews a real graph. Search by topic, choose the starting, fault or repaired state and fork it. The six guided scenarios cover API overload, a flash sale, CDN offload, social writes, a hot partition and checkout across regions. Async jobs and Blank remain available.
- **Ctrl/Cmd K** searches secondary commands, including undo, redo, presets, JSON exchange and full-graph SVG/PNG export. Share makes a validated URL fragment with anonymized node labels and IDs. The encoded topology and settings still reveal architecture details. Anyone with a link can read it. Use JSON for larger graphs. Version 1 imports migrate to version 2 with seed 42. Only version 2 is written.
- **Focus mode** hides editing chrome for a 16:9 desktop recording. Escape restores it. Hover over a chart to compare the same simulated instant across panels. Compare windows during replay to see the change in completion rate. Sparse or unfinished windows stay unavailable.
- **Inspector** exposes policies by node type. Traffic settings configure read retries, seed, directed regional delays, outages and sample USD coefficients. The edge library adds DNS, CDN, gateway, token bucket, breaker, sharding and partitioned log components. The model guide explains their assumptions.
- **Learn** starts a local practice incident. Diagnose the trigger, edit the graph and grade a snapshot. Interview mode hides hints. Each evaluator rebuilds required routes, fixes demand and seed, warms for three simulated seconds, applies the fault, allows two seconds to settle and checks four one-second samples. Throughput, latency, failures, resilience and budget contribute 30, 20, 20, 20 and 10 points. Practice budget uses a fixed rubric separate from the live illustrative invoice.
- **Advisor** compares a single capacity change in isolated seeded runs. Preview the evidence before applying or undoing. **Classroom** exchanges assignment and editable result files locally. Local scores are learning aids. Hosted rooms, teacher submissions, a free template exchange and optional AI review require explicit configuration.
- **Retry accounting** keeps the logical request pending during backoff. A second attempt adds work and cost but can complete that request only once. Try disabling the database with retries enabled and compare attempts with generated demand. Once the database recovers, retrying may restore more reads at the cost of a second burst. See the field guide for the exact budget.

## Try the 45-second demo

Click **Run demo**. Exit returns to the previous graph and pause setting with fresh telemetry. Restart replays from baseline. To reproduce it manually, choose the Read heavy preset.

1. At 1,000 reads/s, the balancer sends 500/s to each API. Enter 100000 in Traffic and press Enter. The database can finish 12,000/s. Its 24,000-place buffer fills in roughly 0.27 seconds after the step, then excess traffic drops. Queuing adds up to about two seconds of delay.
2. Click **Insert cache**. Both APIs now use one 120,000/s cache. With a 95% read hit ratio, only about 5,000/s reach the database. Its spare 7,000/s drains the backlog. Inspect the database to distinguish incoming from processed rates.
3. Kill API 01. The balancer sends all requests to API 02. Its 60,000/s limit causes another backlog. Scale API 02 to duplicate its links and capacity. Once the backlog clears, successful throughput returns to the offered rate. Warning remains while a node is offline. Restore it to clear the warning.

## Edit and inspect

Drag components onto the board or click to add. Connect output to input, left to right on desktop or top to bottom on phones. Select a node to configure it. The sliders button opens simulation settings. Shift-drag to select a group. Delete removes selected nodes and edges. Ctrl/Cmd+D duplicates selected nodes with internal links. Ctrl/Cmd+Z undoes edits, Shift redoes. Space toggles pause, R resets the run, F fits the graph, Escape closes the inspector. The keyboard button lists shortcuts. Use Layout to arrange by depth. On small screens pinch or zoom to work on individual cards.

Spike raises demand to 100,000 rps for five simulated seconds. Pause freezes it. Stop, reset or a manual rate change cancels it. The temporary rate stays out of saved projects and undo history. Speed changes simulated time. Read percentage determines the write complement. The async preset shows queue admission separately from worker completion. The inspector reports live admission and cache hit rates. The bottom drawer lists health transitions.

The browser stores the most recent version-2 graph and settings locally, including node outages. Export JSON to back up work. Imports validate structure, numeric limits, IDs, endpoint types and acyclicity before confirmation. Presets and imports replace the current document and reset telemetry. Editing history is memory-only and limited to 60 snapshots. Simulation time does not rewind on undo.

## How it works

```text
                         ┌ API 01 ┐
Client → Load balancer ──┤        ├─→ [optional shared Redis] → Database
                         └ API 02 ┘

React Flow → Zustand document → worker → Engine
   ↑                               ↓
cards + Canvas 2D ← telemetry snapshots → charts and incidents
```

The worker advances in fixed 20 ms ticks using elapsed time and speed, with bounded catch-up work per callback. Each run starts with seed 42. At each tick the engine adds offered rate / 50, carries fractions, and splits whole requests among clients. Seeded stochastic rounding partitions read and write cohorts. Each batch carries count, birth time, type, source, destination and arrival time. Cache hits use the same rounding model. These aggregates smooth real-world variance.

A node spends up to its capacity / 50 per tick, carrying fractional credits only. Service uses FIFO order and clips the remaining tail to the buffer size. Zero buffer allows immediate service. Each hop takes one tick plus global network and receiving-node delay, rounded up to ticks. Client delay applies at generation. Timeout is measured from birth. Unconnected outputs fail except terminal workers, databases and successful cache reads. All splits distribute requests by rotating round robin. Balancers skip offline destinations immediately. DNS refreshes on TTL expiry. Queues route to workers. Admission does not count as success.

On kill or deletion, resident work and flights targeting that node fail at the next tick. Already dispatched requests follow their original destination even if the edge disappears. Waiting work follows the new outgoing routes when served. The invariant is **generated = successful + failed + queued + in flight**. Reset starts new accounting.

Rates use the last simulated second or elapsed window during warm-up. Error percentage uses failed / (successful + failed) in that window. Failed count is cumulative. Utilization is processed rate divided by capacity, capped at 100%. Latency estimates use count-weighted nearest ranks over successful completion ages in the same window, including the final service tick. Empty percentiles show a dash. Charts retain 120 samples and the incident list retains 50 transitions.

Routes use straight runs and rounded corners. A solid wire indicates a connected path. Dashed wires touch an offline node. Moving dashes follow sampled SVG paths, with speed based on the logarithm of throughput. Length determines spacing and the whole canvas has a budget of 500 dashes. Pausing or enabling reduced motion replaces moving dashes with stationary arrows on active routes. The simulation runs independently of rendering.

## Scope

This is a teaching model. It models limited read retries and omits response paths, cache warming, persistence of queued jobs across runs and correlated failures. A message queue uses a bounded FIFO with a dispatch rate. No background jobs run outside the browser. Documents support up to 64 nodes and 256 links. Dense graphs, very long delays or background-tab throttling can reduce real-time playback speed. Testing targets Chromium. Phone layouts use a compact chart strip.

## Additional verification

Use a loopback production preview for browser checks. After `npm run build`, start `npx vite preview --port 4192 --strictPort` and in another terminal run these checks.

```sh
PREVIEW_URL=http://localhost:4192 npm run test:e2e -- --workers=2
node scripts/soak.mjs http://localhost:4192
```

The second command runs Chromium for just over two minutes at 4× simulated speed. It exercises overload, cache insertion, API loss, scale-out and restoration. It checks worker request accounting on each observed snapshot, then verifies the worker closes on navigation. Each JSON line includes post-GC page heap bytes, DOM counts, simulated milliseconds and cumulative traffic. Heap collection changes timing. Use this check for retention trends only, not animation performance.

For opt-in hosted testing see [server setup](server/README.md). The hosted tests use temporary accounts, in-memory databases and intercepted provider responses. They require no external services.
