import { test, expect } from "vitest";
import { Engine } from ".";
import { documentSchema, type Kind } from "../schemas";
import { node, preset } from "../templates";
function setup(type: Kind, targets = 1) {
  const g = preset("Blank"),
    e = new Engine();
  const subject = node(type, "s", 1, 1);
  const db = Array.from({ length: targets }, (_, i) =>
    node(type === "Kafka" ? "Worker" : "Database", "d" + i, 2, i),
  );
  g.nodes = [node("Client", "c", 0, 0), subject, ...db];
  g.edges = [
    { source: "c", target: "s" },
    ...db.map((d) => ({ source: "s", target: d.id })),
  ];
  function run(ticks = 100) {
    for (let i = 0; i < ticks; i++) {
      e.tick(g);
      const v = e.snapshot(g);
      expect(v.generated).toBe(v.success + v.failed + v.pending);
    }
    return e.snapshot(g);
  }
  return { g, e, subject, db, run };
}
test("explicit migration, limits and round-trip", () => {
  const migrated = documentSchema.parse({ ...preset(), version: 1 });
  expect(migrated.version).toBe(2);
  expect(migrated.seed).toBe(42);
  const g = {
    ...migrated,
    pricing: { hour: 0.4, transfer: 0.03, requests: 1 },
    backoff: 100,
    retries: 2,
  };
  expect(documentSchema.parse(JSON.parse(JSON.stringify(g)))).toEqual(g);
  expect(documentSchema.safeParse({ ...g, seed: Infinity }).success).toBe(
    false,
  );
  expect(documentSchema.safeParse({ ...g, latency: [[1]] }).success).toBe(
    false,
  );
});
test("limiter starts full then refills at configured sustained rate", () => {
  const { subject, run } = setup("Rate limiter");
  subject.capacity = 100;
  subject.burst = 30;
  expect(run(2).success).toBe(0);
  expect(run(2).success).toBe(32);
  const v = run();
  expect(v.nodes.s.throttled).toBe(900);
  expect(v.ok).toBe(100);
});
test("DNS respects TTL and one-way latency on region failover", () => {
  const { subject, db, g, run } = setup("DNS", 2);
  subject.ttl = 500;
  db[0].region = "West";
  db[1].region = "Europe";
  expect(run(10).nodes.d0.rate).toBeGreaterThan(0);
  g.outages = ["West"];
  expect(run(8).nodes.d1.rate).toBe(0);
  const v = run();
  expect(v.nodes.d1.rate).toBe(1000);
  expect(v.p95).toBe(160);
  g.outages = [];
  expect(run().nodes.d0.rate).toBe(1000);
});
test("CDN offloads reads only and gateway delay adds latency", () => {
  const { subject, g, run } = setup("CDN");
  subject.ratio = 100;
  expect(run().nodes.d0.rate).toBe(0);
  g.reads = 0;
  expect(run().nodes.d0.rate).toBe(1000);
  subject.type = "API gateway";
  subject.delay = 20;
  subject.capacity = 500;
  subject.buffer = 0;
  const v = run();
  expect(v.p95).toBe(80);
  expect(v.ok).toBe(500);
});
test("breaker reopens on failed probes, closes on recovery", () => {
  const { subject, db, run } = setup("Circuit breaker");
  subject.cooldown = 200;
  db[0].down = true;
  expect(run(6).nodes.s.breaker).toBe("open");
  expect(run(12).events.filter((t) => t.endsWith("· open")).length).toBe(2);
  db[0].down = false;
  const v = run();
  expect(v.nodes.s.breaker).toBe("closed");
  expect(v.ok).toBe(1000);
});
test("retries spend budget only for reads and remain deterministic under edits", () => {
  const { db, g, e, run } = setup("API gateway");
  db[0].down = true;
  expect(run().attempts).toBe(2000);
  g.retries = 3;
  g.budget = 50;
  g.timeout = 500;
  g.seed = 930;
  e.reset();
  const v = run();
  expect(v.retries).toBeGreaterThan(0);
  expect(v.attempts).toBeLessThanOrEqual(v.generated * 1.5);
  e.reset();
  expect(run()).toEqual(v);
  db[0].down = false;
  run(5);
  g.nodes.pop();
  g.edges.pop();
  run(10);
  g.reads = 0;
  e.reset();
  expect(run().retries).toBe(0);
});
test("autoscaling waits for sustained demand and warmup, respects bounds", () => {
  const { g, subject, run } = setup("API server");
  Object.assign(subject, {
    capacity: 500,
    minReplicas: 1,
    maxReplicas: 3,
    scaleOut: 80,
    scaleIn: 30,
    startup: 200,
    sustain: 100,
    cooldown: 200,
  });
  const boot = run(10);
  expect(boot.nodes.s.desired).toBe(2);
  expect(boot.nodes.s.ready).toBe(1);
  expect(run().nodes.s.ready).toBe(3);
  g.rate = 100;
  expect(run().nodes.s.ready).toBe(1);
  for (let i = 0; i < 8; i++) {
    g.rate = i % 2 ? 100 : 1000;
    expect(run(2).nodes.s.ready).toBe(1);
  }
});
test("writes require primary, replica reads see stale risk until lag clears", () => {
  const { g, db, run } = setup("API gateway", 2);
  db[0].role = "primary";
  db[1].role = "replica";
  g.reads = 50;
  const v = run();
  expect(v.nodes.d0.rate).toBe(500);
  expect(v.nodes.d1.stale).toBe(500);
  expect(v.replication).toBeGreaterThan(0);
  db[0].down = true;
  expect(run().error).toBe(50);
  db[0].down = false;
  expect(run().error).toBe(0);
  g.reads = 100;
  expect(run().nodes.d1.stale).toBe(0);
});
test("skew overloads a single shard, seed affects routing", () => {
  const { g, db, subject, e, run } = setup("Shard router", 3);
  g.rate = 5000;
  subject.skew = 73;
  db.forEach((d) => (d.capacity = 2000));
  const v = run();
  expect(v.nodes.d0.depth).toBeGreaterThan(0);
  expect(v.nodes.d1.depth).toBe(0);
  g.rate = 50;
  e.reset();
  const one = run(12);
  g.seed = 199;
  e.reset();
  expect(run(12).nodes.d0.input).not.toBe(one.nodes.d0.input);
});
test("partition lag, retention and consumer group ceiling", () => {
  const { db, subject, run } = setup("Kafka", 3);
  subject.partitions = 2;
  subject.retention = 200;
  db.forEach((d) => (d.down = true));
  const v = run();
  expect(v.nodes.s.lag).toEqual([100, 100]);
  expect(v.nodes.s.expired).toBe(1000);
  expect(v.nodes.s.admitted).toBe(1000);
  db.forEach((d) => (d.down = false));
  const w = run();
  expect(w.nodes.d2.rate).toBe(0);
  expect(w.ok).toBe(1000);
});
test("illustrative cost separates node runtime, handled requests and transfer", () => {
  const { g, db, run } = setup("API gateway");
  db[0].region = "West";
  g.pricing = { requests: 1, hour: 1, transfer: 1 };
  expect(run(1).cost.perMillion).toBeNull();
  const v = run(49);
  expect(v.cost.hour).toBeCloseTo(2 / 3600, 8);
  expect(v.cost.transfer).toBeCloseTo(0.00096, 8);
  expect(v.cost.requests).toBeCloseTo((1000 + 960 + 880) / 1e6, 8);
  expect(v.cost.monthly).toBeCloseTo(v.cost.total * 3600 * 730);
});

test("database roles cannot bypass the regional endpoint cached by DNS", () => {
  const { db, subject, run } = setup("DNS", 2);
  subject.ttl = 500;
  db[0].role = "primary";
  db[1].role = "replica";
  db[1].region = "West";
  expect(run(10).nodes.d1.input).toBe(0);
  db[0].down = true;
  expect(run(8).nodes.d1.input).toBe(0);
  expect(run().nodes.d1.input).toBe(1000);
  db[0].down = false;
  expect(run().nodes.d0.input).toBe(1000);
});

test("mixed failures, retries and topology edits drain all outstanding work", () => {
  const replay = () => {
    const { subject, db, g, e } = setup("Circuit breaker", 2);
    Object.assign(g, {
      rate: 100000,
      reads: 84,
      retries: 3,
      budget: 25,
      backoff: 100,
      timeout: 1200,
    });
    subject.cooldown = 300;
    db[0].region = "West";
    db[1].region = "Europe";
    const phases = [];
    for (let tick = 0; tick < 600; tick++) {
      if (tick === 100) g.outages = ["West"];
      if (tick === 160) db[1].down = true;
      if (tick === 200) {
        g.edges.pop();
        g.nodes.pop();
      }
      if (tick === 240) {
        g.outages = [];
        db[0].capacity = 120000;
      }
      if (tick === 500) g.rate = 0;
      e.tick(g);
      const s = e.snapshot(g);
      expect(s.generated).toBe(s.success + s.failed + s.pending);
      expect(s.attempts).toBe(s.generated + s.retries);
      expect(s.retries).toBeLessThanOrEqual(s.generated * 0.25);
      if (tick % 100 === 99) phases.push(s);
    }
    const end = phases.at(-1)!;
    expect(end.pending).toBe(0);
    expect(end.retries).toBeGreaterThan(0);
    expect(end.failed).toBeGreaterThan(0);
    expect(phases[4].ok).toBe(100000);
    return phases;
  };
  expect(replay()).toEqual(replay());
});
