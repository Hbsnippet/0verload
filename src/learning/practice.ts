import { Engine, dt } from "../engine";
import { preset, cache, node, layout } from "../templates";
import { documentSchema, type Graph } from "../schemas";

export const tasks = [
  {
    name: "Save the database",
    tag: "Caching",
    load: 100000,
    cap: 0.7,
    fault: "Read surge",
    constraint:
      "Keep database capacity fixed. You may insert one shared Redis cache.",
    hints: [
      "Inspect incoming reads at the database.",
      "Which component can terminate repeated reads upstream?",
    ],
    solution:
      "A shared cache at 95% hits forwards 5,000 of the 100,000 reads/s. The database can handle 12,000/s.",
  },
  {
    name: "Survive API loss",
    tag: "Failover",
    load: 90000,
    cap: 0.75,
    fault: "API 01 offline",
    constraint: "Retain the cache. Resize API 02 or scale out the APIs.",
    hints: [
      "Inspect the remaining healthy targets.",
      "Divide demand by the surviving server count.",
    ],
    solution:
      "Raise API 02 to 100,000 rps or add a third server. Two surviving 60k servers share the load.",
  },
  {
    name: "Drain the queue",
    tag: "Async",
    load: 3000,
    cap: 0.64,
    fault: "Write burst",
    constraint: "Resize the consumer. Preserve the queue and producer routes.",
    hints: [
      "Compare admission with completion.",
      "The consumer needs enough capacity to keep pace.",
    ],
    solution:
      "Raise the worker to 4,000 jobs/s. Throughput above admission lets queued work drain.",
  },
  {
    name: "Isolate the hot shard",
    tag: "Sharding",
    load: 18000,
    cap: 0.78,
    fault: "Hot key burst",
    constraint: "Resize individual shards. Preserve the key distribution.",
    hints: [
      "Look for imbalance across shards.",
      "Size for the busiest partition rather than average utilization.",
    ],
    solution:
      "Provision 20,000 rps on Shard 01. It receives most of the requests, so unused capacity on Shard 02 cannot help.",
  },
  {
    name: "Survive a regional fault",
    tag: "Geography",
    load: 90000,
    cap: 0.75,
    fault: "West offline",
    constraint: "Resize the surviving API. Preserve the regions and links.",
    hints: [
      "Trace the healthy route after West fails.",
      "The traffic still reaches the balancer at its original rate.",
    ],
    solution:
      "Raise API 02 in East to 100,000 rps. The balancer can then redirect the full demand away from West.",
  },
] as const;
export function byId(g: Graph, id: string) {
  return g.nodes.find((n) => n.id === id)!;
}
export function starter(i: number) {
  const g = preset(i === 2 ? "Async jobs" : "Read heavy");
  g.name = tasks[i].name;
  g.seed = 42;
  g.rate = tasks[i].load;
  if (i === 1 || i === 4) {
    cache(g);
    const c = g.nodes.at(-1)!;
    for (const e of g.edges) {
      if (e.target === c.id) e.target = "shared";
      if (e.source === c.id) e.source = "shared";
    }
    c.id = "shared";
    if (i === 4) {
      for (const n of g.nodes) n.region = n.id === "a" ? "West" : "East";
    }
  }
  if (i === 3) {
    const router = node("Shard router", "sh", 0, 0);
    router.skew = 90;
    byId(g, "d").name = "Shard 01";
    g.nodes.push(router, node("Database", "d2", 0, 0, "Shard 02"));
    for (const e of g.edges) if (e.target === "d") e.target = "sh";
    g.edges.push({ source: "sh", target: "d" }, { source: "sh", target: "d2" });
    layout(g);
  }
  return g;
}
export function inject(g: Graph, i: number) {
  if (i === 1) byId(g, "a").down = true;
  else if (i === 4) g.outages = ["West"];
  else g.rate = tasks[i].load;
}
export function warmup(g: Graph, i: number) {
  if (i !== 1 && i !== 4) g.rate = i === 2 ? 400 : 1000;
}
const routeKeys = (g: Graph) =>
  g.edges
    .map((e) => e.source + ">" + e.target)
    .sort()
    .join("|");

// Reconstruct only allowed edits. Never grade arbitrary imported settings or a running worker.
export function candidate(i: number, student: Graph) {
  const graph = documentSchema.parse(student);
  const base = starter(i);
  const error = () => {
    throw Error(
      "Restore the required nodes and routes or retry with a clean starter.",
    );
  };
  if (i === 0) {
    const added = graph.nodes.find((n) => n.type === "Redis cache");
    if (added) {
      cache(base);
      const n = base.nodes.at(-1)!;
      for (const e of base.edges) {
        if (e.target === n.id) e.target = added.id;
        if (e.source === n.id) e.source = added.id;
      }
      Object.assign(n, {
        id: added.id,
        ratio: added.ratio,
        capacity: added.capacity,
      });
    }
  }
  if (i === 1) {
    for (const n of graph.nodes) {
      if (n.type === "API server" && !byId(base, n.id)) {
        base.nodes.push({ ...byId(base, "b"), id: n.id, capacity: n.capacity });
        base.edges.push(
          { source: "l", target: n.id },
          { source: n.id, target: "shared" },
        );
      }
    }
  }
  if (
    base.nodes.length !== graph.nodes.length ||
    routeKeys(base) !== routeKeys(graph)
  )
    error();
  for (const n of base.nodes) {
    const actual = byId(graph, n.id);
    if (!actual || actual.type !== n.type) error();
    if (
      (i === 2 && n.id === "w") ||
      (i === 3 && n.type === "Database") ||
      ((i === 1 || i === 4) && n.id === "b")
    )
      n.capacity = actual.capacity;
  }
  return base;
}

// Published fixed practice tariff prevents editing the configured pricing to improve a grade.
export function tariff(g: Graph) {
  return g.nodes.reduce((sum, n) => sum + 0.04 + n.capacity / 2000000, 0);
}
export function grade(i: number, student: Graph) {
  const g = candidate(i, student);
  const e = new Engine(),
    t = tasks[i];
  warmup(g, i);
  const seconds = () => {
    for (let j = 0; j < 1000 / dt; j++) e.tick(g);
    return e.snapshot(g);
  };
  seconds();
  seconds();
  seconds();
  inject(g, i);
  seconds();
  seconds();
  const samples = Array.from({ length: 4 }, seconds);
  const served = samples.reduce((sum, s) => sum + s.ok, 0) / 4;
  const errors = Math.max(...samples.map((s) => s.error));
  const p95 = Math.max(...samples.map((s) => s.p95 ?? Infinity));
  const floor = Math.min(...samples.map((s) => s.ok));
  const cost = tariff(g);
  const checks = [
    {
      name: "Throughput",
      weight: 30,
      pass: served >= t.load * 0.99,
      value: served + " rps",
      goal: "≥ " + t.load * 0.99 + " rps",
      tip: "Increase sustainable processing capacity.",
    },
    {
      name: "Worst p95",
      weight: 20,
      pass: served > 0 && p95 <= 250,
      value: isFinite(p95) ? p95 + " ms" : "No samples",
      goal: "≤ 250 ms",
      tip: "Reduce queuing on the slowest path.",
    },
    {
      name: "Worst failures",
      weight: 20,
      pass: served > 0 && errors <= 1,
      value: errors.toFixed(2) + "%",
      goal: "≤ 1%",
      tip: "Inspect the first route with drops.",
    },
    {
      name: "Resilience",
      weight: 20,
      pass: floor >= t.load * 0.98 && samples.at(-1)!.depth === 0,
      value: floor + " rps · " + samples.at(-1)!.depth + " queued",
      goal: "≥ " + t.load * 0.98 + " rps · empty queue",
      tip: "Leave enough headroom to drain the backlog.",
    },
    {
      name: "Hourly budget",
      weight: 10,
      pass: cost <= t.cap,
      value: "$" + cost.toFixed(4),
      goal: "≤ $" + t.cap.toFixed(2),
      tip: "Reduce overprovisioned capacity.",
    },
  ];
  return {
    score: checks.reduce((s, c) => s + (c.pass ? c.weight : 0), 0),
    checks,
  };
}
export function compare(graph: Graph) {
  const g = documentSchema.parse(graph);
  const run = () => {
    const e = new Engine();
    for (let j = 0; j < 5000 / dt; j++) e.tick(g);
    return e.snapshot(g);
  };
  const before = run();
  const n = g.nodes
    .filter((n) => !n.down)
    .sort((a, b) => {
      const pressure = (id: string) => {
        const m = before.nodes[id];
        return m.drops + m.depth + m.util / 100;
      };
      return pressure(b.id) - pressure(a.id);
    })
    .find((n) => {
      const m = before.nodes[n.id];
      return n.capacity < 1000000 && (m.depth || m.util >= 90) && m.input > 0;
    });
  if (!n) return null;
  const m = before.nodes[n.id];
  const old = n.capacity;
  n.capacity = Math.min(1e6, Math.ceil(Math.max(old * 1.25, m.input * 1.15)));
  const after = run();
  return {
    id: n.id,
    name: n.name,
    old,
    capacity: n.capacity,
    input: m.input,
    drops: m.drops,
    depth: m.depth,
    change: (n.capacity - old) / 2000000,
    before: before.ok,
    after: after.ok,
    p95: before.p95,
    next: after.p95,
  };
}
