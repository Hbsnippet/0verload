import { Engine, dt } from "../engine";
import { node, preset, cache, layout } from "../templates";

export function lessonGraph(rate = 1000, cached = false) {
  const g = preset("Blank");
  g.name = "My first API";
  g.rate = rate;
  g.nodes = [
    node("Client", "c", 0, 0),
    node("API server", "a", 0, 0),
    node("Database", "d", 0, 0),
  ];
  g.edges = [
    { source: "c", target: "a" },
    { source: "a", target: "d" },
  ];
  if (cached) cache(g);
  else layout(g);
  return g;
}

// One continuous run preserves work already waiting when the cache is added.
export function runLesson() {
  const engine = new Engine();
  const graph = lessonGraph();
  function sample() {
    for (let i = 0; i < 6000 / dt; i++) engine.tick(graph);
    const s = engine.snapshot(graph);
    return {
      rate: s.offered,
      ok: s.ok,
      error: s.error,
      queued: s.depth,
      db: Math.round(s.nodes.d.input),
    };
  }
  const baseline = sample();
  graph.rate = 20000;
  const surge = sample();
  cache(graph);
  const recovery = sample();
  return [baseline, surge, recovery];
}
