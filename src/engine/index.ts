import type { Graph } from "../schemas";
export const dt = 20;
type Batch = {
  count: number;
  born: number;
  read: boolean;
  to: string;
  from: string;
  due: number;
};
const state = () => ({ fifo: [] as Batch[], depth: 0, credit: 0, cursor: 0 });
const metrics = () => ({
  input: 0,
  rate: 0,
  util: 0,
  depth: 0,
  drops: 0,
  hits: 0,
  reads: 0,
  admitted: 0,
});
const frame = () => ({
  offered: 0,
  ok: 0,
  lost: 0,
  ages: new Map<number, number>(),
  nodes: {} as Record<string, ReturnType<typeof metrics>>,
  flows: {} as Record<string, number>,
});
export class Engine {
  time = 0;
  generated = 0;
  success = 0;
  failed = 0;
  fraction = 0;
  seed = 42;
  paused = false;
  states = new Map<string, ReturnType<typeof state>>();
  flights: Batch[] = [];
  window: ReturnType<typeof frame>[] = [];
  reset() {
    Object.assign(this, new Engine());
  }
  split(n: number, p: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((n * p) / 100 + this.seed / 4294967296);
  }
  tick(g: Graph) {
    if (this.paused) return;
    this.time += dt;
    const f = frame(),
      nodes = new Map(g.nodes.map((n) => [n.id, n]));
    const lose = (id: string, k: number) => {
      if (f.nodes[id]) f.nodes[id].drops += k;
      this.failed += k;
      f.lost += k;
    };
    for (const n of g.nodes) {
      f.nodes[n.id] = metrics();
      if (!this.states.has(n.id)) this.states.set(n.id, state());
    }
    for (const [id, s] of this.states)
      if (!nodes.has(id) || nodes.get(id)?.down) {
        lose(id, s.depth);
        this.states.delete(id);
      }
    const clients = g.nodes.filter((n) => n.type === "Client");
    this.fraction += clients.length ? g.rate : 0;
    const count = (f.offered = Math.floor(this.fraction / 50));
    this.fraction %= 50;
    this.generated += count;
    clients.forEach((n, i) => {
      const k =
          Math.floor(count / clients.length) +
          ((i + clients.length - ((this.generated - count) % clients.length)) %
            clients.length <
          count % clients.length
            ? 1
            : 0),
        r = this.split(k, g.reads);
      for (const read of [true, false])
        if (read ? r : k - r)
          this.flights.push({
            to: n.id,
            from: "",
            read,
            count: read ? r : k - r,
            due: this.time + n.delay,
            born: this.time,
          });
    });
    const next: Batch[] = [];
    for (const b of this.flights) {
      const s = this.states.get(b.to),
        m = f.nodes[b.to];
      if (!s || this.time - b.born >= g.timeout) {
        lose(b.to, b.count);
        continue;
      }
      if (b.due > this.time) {
        next.push(b);
        continue;
      }
      m.input += b.count;
      s.fifo.push(b);
      s.depth += b.count;
    }
    this.flights = next;
    for (const n of g.nodes) {
      const s = this.states.get(n.id),
        m = f.nodes[n.id];
      if (!s) continue;
      const targets = g.edges.filter(
        (e) =>
          e.source === n.id &&
          (n.type !== "Load balancer" || !nodes.get(e.target)?.down),
      );
      s.credit += n.capacity;
      let room = Math.floor(s.credit / 50);
      s.credit %= 50;
      let head = 0;
      while (head < s.fifo.length) {
        const b = s.fifo[head],
          age = this.time - b.born;
        if (age >= g.timeout) {
          lose(n.id, b.count);
          s.depth -= b.count;
          head++;
          continue;
        }
        if (!room) break;
        const k = Math.min(room, b.count);
        room -= k;
        s.depth -= k;
        b.count -= k;
        if (!b.count) head++;
        m.rate += k;
        let done =
          n.type === "Database" || (n.type === "Worker" && !targets.length)
            ? k
            : 0;
        if (n.type === "Redis cache" && b.read) {
          m.reads += k;
          done = this.split(k, n.ratio);
          m.hits += done;
        }
        if (done) {
          this.success += done;
          f.ok += done;
          f.ages.set(age + dt, (f.ages.get(age + dt) || 0) + done);
        }
        const rest = k - done;
        if (!targets.length) {
          lose(n.id, rest);
          continue;
        }
        const size = targets.length;
        targets.forEach(({ target }, i) => {
          const num =
            Math.floor(rest / size) +
            ((i + size - (s.cursor % size)) % size < rest % size ? 1 : 0);
          if (!num) return;
          const key = n.id + ">" + target;
          f.flows[key] = (f.flows[key] || 0) + num;
          next.push({
            ...b,
            count: num,
            from: n.id,
            to: target,
            due: this.time + dt + g.network + nodes.get(target)!.delay,
          });
        });
        s.cursor += rest;
      }
      s.fifo = s.fifo.slice(head);
      let overflow = 0;
      while (s.depth > n.buffer) {
        const last = s.fifo.at(-1)!,
          k = Math.min(last.count, s.depth - n.buffer);
        overflow += k;
        lose(n.id, k);
        last.count -= k;
        s.depth -= k;
        if (!last.count) s.fifo.pop();
      }
      m.depth = s.depth;
      m.admitted = Math.max(0, m.input - overflow);
      m.util = n.capacity
        ? (m.rate * 100) / n.capacity
        : m.input || s.depth
          ? 2
          : 0;
    }
    this.window.push(f);
    if (this.window.length > 50) this.window.shift();
  }
  snapshot(g: Graph) {
    const sum = frame(),
      scale = 50 / (this.window.length || 1);
    for (const n of g.nodes) sum.nodes[n.id] = metrics();
    for (const f of this.window) {
      sum.offered += f.offered;
      sum.ok += f.ok;
      sum.lost += f.lost;
      for (const [age, k] of f.ages)
        sum.ages.set(age, k + (sum.ages.get(age) || 0));
      for (const [id, v] of Object.entries(f.flows))
        sum.flows[id] = (sum.flows[id] || 0) + v * scale;
      for (const [id, m] of Object.entries(f.nodes)) {
        const a = sum.nodes[id];
        if (!a) continue;
        for (const key of Object.keys(m) as (keyof typeof m)[])
          a[key] += m[key] * scale;
        a.depth = m.depth;
      }
    }
    const ages = [...sum.ages].sort(([a], [b]) => a - b);
    function percentile(p: number) {
      let left = sum.ok * p;
      for (const [age, k] of ages) if ((left -= k) <= 0) return age;
      return null;
    }
    const pending =
      this.flights.reduce((a, b) => a + b.count, 0) +
      [...this.states.values()].reduce((a, b) => a + b.depth, 0);
    const values = Object.values(sum.nodes);
    for (const m of values) m.util = Math.min(m.util, 100);
    return {
      time: this.time,
      generated: this.generated,
      success: this.success,
      failed: this.failed,
      pending,
      offered: Math.round(sum.offered * scale),
      ok: Math.round(sum.ok * scale),
      error: (100 * sum.lost) / Math.max(1, sum.ok + sum.lost),
      nodes: sum.nodes,
      flows: sum.flows,
      depth: values.reduce((a, b) => a + b.depth, 0),
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      health: sum.lost
        ? "Critical"
        : g.nodes.some((n) => n.down) ||
            values.some((m) => m.util >= 90 || m.depth)
          ? "Warning"
          : sum.offered
            ? "Healthy"
            : "Idle",
    };
  }
}
export type Snapshot = ReturnType<Engine["snapshot"]>;
