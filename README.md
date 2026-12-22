<div align="center">

# Overload

**Build a system. Break it with traffic. See what fixes it.**

[Open Overload ↗](https://0verload.hamdanbashar07.workers.dev/) &nbsp; · &nbsp; [Desktop demo](docs/media/demo.mp4) &nbsp; · &nbsp; [Mobile walkthrough](docs/media/mobile.mp4) &nbsp; · &nbsp; [Run locally](#run-locally)

</div>

<a href="https://0verload.hamdanbashar07.workers.dev/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/dark.png">
    <img src="docs/media/light.png" alt="Overload workspace showing traffic split across two API servers, a shared database and live performance charts" width="100%">
  </picture>
</a>

Overload is an interactive system design playground. Draw an architecture, send simulated requests through it and watch queues, latency and errors change as you edit. Take a server offline, add a cache or move traffic between regions while the system runs.

The public playground runs entirely in your browser. You can experiment with up to **100,000 simulated requests per second** without an account, API key or cloud infrastructure. No load is sent to real services.

## Your first request

Choose **First lesson** in the workspace or open **Learn → Practice → New here? Build your first API**. On a phone, find Learn in the top-left menu.

1. Follow a photo request from the app on your phone to an API server and a database.
2. Guess which service struggles when a photo goes viral. Check your prediction against the queue and error rate.
3. Add a cache and compare how many reads reach the database. The lesson uses a separate simulation. Closing it leaves your design intact.
4. Choose **Open in editor** to experiment with the finished design or **Try a challenge** for a bigger traffic surge.

Prefer to build it yourself? Choose **Build** on a first visit or **Scenarios → Blank → Fork scenario**. The empty canvas shows an example route. As you add the first few components, a short tip explains what to connect next.

## Find the bottleneck in 45 seconds

[Open the playground](https://0verload.hamdanbashar07.workers.dev/) and select **Run demo**. Follow the traffic from the client to the database. At the end, open **Compare windows** to see how each intervention affected throughput.

To try it yourself, start with the **Baseline API** scenario and keep the workload at 100% reads.

| Change | What to watch |
| --- | --- |
| Raise traffic from 1,000 to 100,000 requests/s | The two API servers can keep up together. The database can process only 12,000 requests/s. Its queue fills, latency rises and requests start to fail. |
| Select **Insert cache** | At a 95% hit rate, roughly 5,000 reads/s reach the database. The spare capacity drains its backlog. |
| Take **API 01** offline | The load balancer redirects traffic to API 02. Its 60,000 requests/s capacity becomes the new limit. |
| Scale **API 02** | The new replica shares the load. Watch the backlog clear, then restore API 01 to clear the offline warning. |

Now change the read/write mix. Writes bypass the cache in this model. How many writes can the database handle before the queue starts growing again?

## Build an architecture

Connect up to 64 nodes with 256 directed links. Each node shows its health, throughput and utilization. Select one to inspect the settings that shape its behavior.

| Layer | Components | Experiments |
| --- | --- | --- |
| Traffic and routing | Client, DNS, load balancer, API gateway | Change demand, routing delays and regional availability. |
| Compute and resilience | API server, rate limiter, circuit breaker | Scale replicas, limit bursts and test recovery after failures. |
| Data and caching | Database, Redis cache, CDN, shard router | Compare cache hit rates, replica lag and uneven key distribution. |
| Asynchronous work | Message queue, Kafka, worker | Compare admission with completion and see how partitions limit concurrency. |

**Scenarios** includes a flash sale, video CDN, social feed, hot partition and multi-region checkout. Preview the starting architecture, fault or repair, then fork a copy to edit. Choose **Blank** to design from scratch.

## Read the dashboard

- **Demand and completions** show incoming and successful requests per second. Completions can briefly exceed demand as a queue drains.
- **Estimated p95** shows the age within which 95% of successful requests finished. Check it alongside errors, since failed requests drop out of this calculation.
- **Error rate** measures failures among completed outcomes over the last simulated second. The failed counter in the timeline covers the whole run.
- **Backlog** counts queued requests. Work in transit is tracked separately in the pending total.

Select any chart to freeze its [history window](docs/media/history.png) while the simulation continues. Scrub through the samples and switch metrics to compare the same instant. On wide screens, the top-right reading opens the inspector for the service showing the strongest sign of pressure.

## Practice and share

**Learn** gives you an incident to diagnose. Make a change, then grade the architecture under repeatable conditions. After the fault, choose **Review & grade → Grade snapshot**. You can keep editing and grading the same design. Two hints unlock a pointer on the canvas. Retry starts the exercise over. Use **Restore workspace** before refreshing to get your original design back. Interview mode hides hints. The advisor tests a capacity change in isolated runs so you can compare the results before applying it.

**Share** creates a link with generic node names and IDs. Anyone with the link can still read the topology and configuration. Use JSON to back up an editable project, or export the full diagram as SVG or PNG. [Sharing and export details](src/portable/README.md)

### Change a running system

**Add capacity.** Select an API server and press **Scale**. If a client connects directly to that API, Overload adds a load balancer and puts both API servers behind it. Scale again to add another healthy target to the same pool. The servers share downstream dependencies, so check the database queue as demand grows.

**Add a hop.** Click a wire, drag a compatible component onto it, or choose **Add → Insert on route** on a phone. Pick the connection and preview the new path. **Insert & reroute** applies the change and lays out the graph. **Undo** restores the previous wiring and positions. Only the chosen connection changes, so inserting a cache on one API branch leaves the other branch uncached.

The switch happens in one simulation edit. Requests already traveling on the old connection keep their destination. New traffic follows the updated route. A real rollout also involves provisioning, readiness checks and often a gradual traffic shift. You can still place an unconnected component and wire it yourself.

### Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Add a component | Click or drag from the library | Tap **Add** |
| Connect services | Drag between ports | Tap **Connect**, then the source and destination |
| Open settings | Click a component | Tap a component |
| Edit or delete one component | Right-click or hold the component | Hold it for half a second, then tap **Edit** or **Delete** |
| Edit a group | Shift-drag to select, then duplicate or delete | **Edit → Select all nodes**, then reopen **Edit** |
| Inspect metrics | Select a chart | Open **Dashboard** |
| Find project actions | Ctrl or ⌘ + K | Open the top-left workspace menu, then **Import, export & more** |

**Undo** restores a deleted component and its connections. Press **Space** to pause, **F** to fit the graph and **R** to restart the simulation. **Spike** raises demand for five simulated seconds without changing the saved workload. The browser saves the latest architecture locally. Export JSON before clearing site data.

## How the simulation works

React Flow renders the graph, Zustand stores edits and a Web Worker advances the simulation in 20 ms steps. Requests with shared properties travel in batches. This lets the engine model high demand while the canvas draws a small sample of the traffic.

Every generated request is either successful, failed or pending. A retry adds another attempt while the original request stays pending. A queue accepting a job does not count as successful completion.

The model uses seeded traffic, finite queues and configurable delays. It simplifies cache behavior, replication and network timing. Use the results to compare design choices. Real capacity planning still requires measurements from your workload.

[Engine field guide](docs/engine.md) · [Design guide](docs/design.md) · [Optional hosted service](server/README.md)

## Run locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/Hbsnippet/0verload.git
cd 0verload
npm ci
npm run dev
```

Open the local URL printed by Vite. The default build is self-contained. Shared rooms, hosted assignments and external AI review require the optional service.

<details>
<summary><strong>Testing and production build</strong></summary>

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

The browser suite uses system Chromium when available. Otherwise install it with `npx playwright install chromium`. The production build is written to `dist/`.

To test that bundle, start `npx vite preview --port 4192 --strictPort` and run the following in another terminal.

```sh
PREVIEW_URL=http://localhost:4192 npm run test:e2e
node scripts/soak.mjs http://localhost:4192
```

</details>
