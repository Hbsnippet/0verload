import { Engine, dt, type Snapshot } from "../engine";
import type { Graph } from "../schemas";
export type Command = { id: number; g: Graph; paused: boolean; spike: number };
export type Reply = { id: number; s: Snapshot; finished: number };
let spikeEnd = 0;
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
  if (data.spike !== current?.spike)
    spikeEnd = data.spike ? engine.time + 5000 : 0;
  current = data;
};
setInterval(() => {
  const now = performance.now(),
    elapsed = now - last;
  last = now;
  if (!current) return;
  const { g, id, paused } = current;
  if (!paused) budget += elapsed * g.speed;
  const burst = spikeEnd > engine.time ? { ...g, rate: 100000 } : g;
  for (let i = 0; !paused && i < 50 && budget >= dt; i++) {
    engine.tick(engine.time < spikeEnd ? burst : g);
    budget -= dt;
  }
  self.postMessage({
    id,
    s: engine.snapshot(g),
    finished: engine.time >= spikeEnd ? current.spike : 0,
  } satisfies Reply);
}, 100);
