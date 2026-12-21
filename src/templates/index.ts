import type { Graph, Item, Kind } from "../schemas";
export function node(
  type: Kind,
  id: string,
  x: number,
  y: number,
  name: string = type,
): Item {
  return {
    id,
    type,
    name,
    x,
    y,
    down: false,
    capacity:
      type === "Database"
        ? 12000
        : type === "API server"
          ? 60000
          : type === "Worker"
            ? 800
            : 120000,
    buffer: 24000,
    ratio: 95,
    delay: type === "API gateway" ? 20 : 0,
  };
}
export function preset(mode = "Read heavy"): Graph {
  const asyncMode = mode === "Async jobs";
  return {
    version: 2,
    seed: 42,
    name: mode === "Read heavy" ? "Production API" : mode,
    speed: 1,
    rate: 1000,
    network: 0,
    timeout: 5000,
    reads: asyncMode ? 0 : 100,
    nodes:
      mode === "Blank"
        ? []
        : [
            node("Client", "c", 0, 120),
            node("Load balancer", "l", 240, 120),
            node("API server", "a", 480, 0, "API 01"),
            node("API server", "b", 480, 240, "API 02"),
            ...(asyncMode
              ? [
                  node("Message queue", "d", 740, 120),
                  node("Worker", "w", 980, 120),
                ]
              : [node("Database", "d", 760, 120)]),
          ],
    edges:
      mode === "Blank"
        ? []
        : ["cl", "la", "lb", "ad", "bd", ...(asyncMode ? ["dw"] : [])].map(
            ([source, target]) => ({ source, target }),
          ),
  };
}
export function layout(g: Graph) {
  const depth = new Map(g.nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < g.nodes.length; i++)
    for (const e of g.edges)
      depth.set(
        e.target,
        Math.max(depth.get(e.target)!, depth.get(e.source)! + 1),
      );
  for (const d of new Set(depth.values())) {
    const column = g.nodes.filter((n) => depth.get(n.id) === d);
    column.forEach((n, i) => {
      n.x = d * 260;
      n.y = 120 + (i - (column.length - 1) / 2) * 210;
    });
  }
}
export function cache(g: Graph) {
  const db = g.nodes.find((n) => n.type === "Database");
  if (!db || g.nodes.some((n) => n.type === "Redis cache")) return;
  const id = crypto.randomUUID();
  g.nodes.push(node("Redis cache", id, 0, 0));
  for (const e of g.edges) if (e.target === db.id) e.target = id;
  g.edges.push({ source: id, target: db.id });
  layout(g);
}
export function replica(g: Graph, id: string) {
  const a = g.nodes.find((n) => n.id === id);
  if (!a) return;
  const key = crypto.randomUUID();
  g.nodes.push({
    ...a,
    id: key,
    down: false,
    name:
      "API " +
      String(
        g.nodes.filter((n) => n.type === "API server").length + 1,
      ).padStart(2, "0"),
  });
  g.edges.push(
    ...g.edges
      .filter((e) => e.source === id || e.target === id)
      .map((e) => ({
        source: e.source === id ? key : e.source,
        target: e.target === id ? key : e.target,
      })),
  );
  layout(g);
}
