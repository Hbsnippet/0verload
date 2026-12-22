import { expect, test } from "vitest";
import { Engine } from "../engine";
import { documentSchema, kinds } from "../schemas";
import { preset, replica, splitRoute, canInsert } from ".";

function direct() {
  const g = preset();
  g.nodes = g.nodes.filter((n) => n.id !== "b" && n.id !== "l");
  g.edges = [
    { source: "c", target: "a" },
    { source: "a", target: "d" },
  ];
  g.network = 80;
  return g;
}
test("live cutover preserves flights and reuses the pool on scale and failover", () => {
  const g = direct(),
    e = new Engine();
  function run() {
    for (let i = 0; i < 100; i++) {
      e.tick(g);
      const s = e.snapshot(g);
      expect(s.generated).toBe(s.success + s.failed + s.pending);
      expect(s.failed).toBe(0);
    }
    return e.snapshot(g);
  }
  expect(run().pending).toBeGreaterThan(0);
  const lb = splitRoute(g, g.edges[0], "Load balancer");
  expect(run().nodes[lb.id].input).toBe(1000);
  replica(g, "a");
  expect(run().nodes.a.input).toBe(500);
  g.nodes.find((n) => n.id === "a")!.down = true;
  const copy = g.nodes.at(-1)!;
  // Pending requests to the deliberately killed server can fail.
  for (let i = 0; i < 100; i++) e.tick(g);
  expect(e.snapshot(g).nodes[copy.id].input).toBe(1000);
  expect(g.nodes.filter((n) => n.type === "Load balancer")).toHaveLength(1);
});
test("scaling a direct API provisions a balancer once and keeps dependencies", () => {
  const g = direct();
  replica(g, "a");
  replica(g, "a");
  const lbs = g.nodes.filter((n) => n.type === "Load balancer");
  expect(lbs).toHaveLength(1);
  expect(g.edges.filter((e) => e.source === lbs[0].id)).toHaveLength(3);
  expect(g.edges.filter((e) => e.target === "d")).toHaveLength(3);
  expect(documentSchema.safeParse(g).success).toBe(true);
});
test("insertion choices preserve queue restrictions, roles and sibling order", () => {
  const g = preset("Async jobs");
  for (const link of g.edges)
    for (const kind of kinds) {
      if (!canInsert(g, link, kind)) continue;
      const copy = structuredClone(g);
      splitRoute(copy, link, kind);
      expect(documentSchema.safeParse(copy).success).toBe(true);
    }
  expect(canInsert(g, g.edges.at(-1)!, "API gateway")).toBe(false);
  const db = preset();
  db.nodes.at(-1)!.role = "primary";
  expect(canInsert(db, db.edges.at(-1)!, "Redis cache")).toBe(false);
  const inserted = splitRoute(g, g.edges[1], "Rate limiter");
  expect(g.edges[1].target).toBe(inserted.id);
  expect(g.edges[2].target).toBe("b");
});
