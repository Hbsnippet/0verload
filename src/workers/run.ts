import { Engine, dt, type Snapshot } from "../engine";
import type { Graph } from "../schemas";
export type Command = { id: number; g: Graph; paused: boolean };
export type Reply = { id: number; s: Snapshot };
let current: Command | undefined;
const engine = new Engine();
let last = performance.now(),
  budget = 0;
self.onmessage = ({ data }: MessageEvent<Command>) => {
  if (current && data.id < current.id) return;
  if (current?.id !== data.id || current.g.seed !== data.g.seed) {
    engine.reset();
    last = performance.now();
    budget = 0;
  }
  current = data;
};
setInterval(() => {
  const now = performance.now(),
    elapsed = now - last;
  last = now;
  if (!current) return;
  const { g, id, paused } = current;
  if (!paused) budget += elapsed * g.speed;
  for (let i = 0; !paused && i < 50 && budget >= dt; i++) {
    engine.tick(g);
    budget -= dt;
  }
  self.postMessage({ id, s: engine.snapshot(g) } satisfies Reply);
}, 100);
