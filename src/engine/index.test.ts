import { test, expect } from "vitest";
import { Engine } from ".";
import { preset, cache, replica } from "../templates";
function setup(mode?: string) {
  const e = new Engine(),
    g = preset(mode);
  function run(n = 100) {
    for (let i = 0; i < n; i++) {
      e.tick(g);
      const s = e.snapshot(g);
      expect(s.generated).toBe(s.success + s.failed + s.pending);
    }
    return e.snapshot(g);
  }
  return { e, g, run };
}
test("bounded overload, balanced routing, cache recovery, failover and scaling", () => {
  const { g, run } = setup();
  g.rate = 100000;
  const s = run(300);
  expect(s.nodes.d.util).toBeCloseTo(100);
  expect(s.depth).toBe(24000);
  expect(s.error).toBeGreaterThan(80);
  expect(s.nodes.a.input).toBe(50000);
  cache(g);
  const t = run(300);
  expect(t.nodes.d.input).toBeCloseTo(5000, -2);
  expect(t.depth).toBe(0);
  g.nodes[2].down = true;
  expect(run().nodes.b.input).toBe(100000);
  replica(g, "b");
  expect(run(200).error).toBe(0);
  g.nodes.splice(3, 1);
  g.edges = g.edges.filter((e) => e.target !== "b" && e.source !== "b");
  run();
});
test("pause reset low fractional capacity seeded replay", () => {
  const { g, e, run } = setup();
  g.rate = 3;
  g.nodes[0].capacity = 3;
  g.reads = 57;
  const s = run();
  expect(s.success).toBeGreaterThan(0);
  e.paused = true;
  expect(run()).toEqual(s);
  e.reset();
  expect(run()).toEqual(s);
});
test("all down and timeout", () => {
  const { g, run } = setup();
  g.nodes[2].down = g.nodes[3].down = true;
  expect(run().error).toBe(100);
  g.nodes[2].down = false;
  g.timeout = 30;
  expect(run().error).toBe(100);
});
test("hits misses writes", () => {
  const { g, run } = setup();
  cache(g);
  const c = g.nodes.at(-1)!;
  c.ratio = 100;
  expect(run().nodes.d.input).toBe(0);
  g.reads = 0;
  expect(run().nodes.d.input).toBe(1000);
  g.reads = 100;
  c.ratio = 0;
  expect(run().nodes.d.input).toBe(1000);
});
test("admissions precede worker completion", () => {
  const { run } = setup("Async jobs");
  const s = run();
  expect(s.nodes.d.admitted).toBe(1000);
  expect(s.ok).toBe(800);
});
test("weighted delay, disconnected paths and routing changes", () => {
  const { g, run } = setup();
  g.network = 20;
  g.nodes[2].delay = 100;
  const s = run();
  expect(s.p50).toBe(140);
  expect(s.p95).toBe(240);
  g.edges = [];
  expect(run().error).toBe(100);
});
test("timeouts clear queued work even at zero service", () => {
  const { g, run } = setup();
  g.nodes[4].capacity = 0;
  g.timeout = 500;
  const s = run();
  expect(s.failed).toBeGreaterThan(0);
  expect(s.depth).toBeLessThanOrEqual(500);
  expect(s.p99).toBeNull();
});

test("three API cache rounding reconciles exact one-second totals with work in flight", () => {
  const { g, run } = setup();
  g.rate = 100000;
  cache(g);
  replica(g, "b");
  let prev = run(100);
  const observed = new Set<number>();
  for (let i = 0; i < 10; i++) {
    const current = run(50);
    expect(current.failed).toBe(0);
    expect(current.generated - prev.generated).toBe(100000);
    expect(current.ok).toBe(100000 + prev.pending - current.pending);
    observed.add(current.ok);
    prev = current;
  }
  expect(observed.size).toBeGreaterThan(1);
});
