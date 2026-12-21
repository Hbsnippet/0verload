import {
  defaults,
  delays,
  prices,
  regions,
  type Graph,
  type Item,
  type Link,
} from "../schemas";
export const dt = 20;
type Pass = { id: string; epoch: number };
type Batch = {
  count: number;
  born: number;
  read: boolean;
  to: string;
  from: string;
  due: number;
  origin: string;
  attempt: number;
  passes: Pass[];
  partition?: number;
  arrival?: number;
};
type Outcome = { time: number; bad: number; total: number };
const state = () => ({
  fifo: [] as Batch[],
  depth: 0,
  credit: 0,
  cursor: 0,
  tokens: undefined as undefined | number,
  dns: "",
  refresh: 0,
  lastWrite: 0,
  ready: 1,
  desired: 1,
  activeAt: 0,
  coolUntil: 0,
  pressure: 0,
  breaker: "closed",
  epoch: 0,
  probe: false,
  until: 0,
  samples: [] as Outcome[],
  partitionCursor: 0,
});
type State = ReturnType<typeof state>;
const metrics = () => ({
  input: 0,
  rate: 0,
  util: 0,
  depth: 0,
  drops: 0,
  hits: 0,
  reads: 0,
  admitted: 0,
  stale: 0,
  expired: 0,
  throttled: 0,
});
const frame = () => ({
  offered: 0,
  ok: 0,
  lost: 0,
  ages: new Map<number, number>(),
  nodes: {} as Record<string, ReturnType<typeof metrics>>,
  flows: {} as Record<string, number>,
});
export function offline(n: Item, g: Graph) {
  return !!(n.down || g.outages?.includes(n.region ?? "East"));
}
export function transit(g: Graph, a: Item, b: Item) {
  const i = regions.indexOf(a.region ?? "East"),
    j = regions.indexOf(b.region ?? "East");
  return i === j ? 0 : (g.latency ?? delays)[i][j];
}
function fair(count: number, index: number, size: number, cursor: number) {
  return (
    Math.floor(count / size) +
    Number((index + size - (cursor % size)) % size < count % size)
  );
}
export class Engine {
  time = 0;
  generated = 0;
  success = 0;
  failed = 0;
  fraction = 0;
  seed = 42;
  paused = false;
  attempts = 0;
  retries = 0;
  replication = 0;
  costs = { hour: 0, requests: 0, transfer: 0 };
  events: string[] = [];
  states = new Map<string, State>();
  flights: Batch[] = [];
  window: ReturnType<typeof frame>[] = [];
  reset() {
    Object.assign(this, new Engine());
  }
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  split(n: number, p: number) {
    return Math.floor((n * p) / 100 + this.random());
  }
  private event(n: Item, msg: string) {
    this.events.unshift(
      (this.time / 1000).toFixed(2) + "s · " + n.name + " · " + msg,
    );
    if (this.events.length > 40) this.events.pop();
  }
  private resize(n: Item, s: State, util: number) {
    if (n.type !== "API server") return;
    const cfg = { ...defaults, ...n };
    const clamp = (r: number) =>
      Math.max(cfg.minReplicas, Math.min(cfg.maxReplicas, r));
    s.ready = clamp(s.ready);
    s.desired = clamp(s.desired);
    if (s.ready !== s.desired && this.time >= s.activeAt) {
      s.ready = s.desired;
      this.event(n, s.ready + " ready");
    }
    if (s.ready !== s.desired || this.time < s.coolUntil) return;
    const dir =
      util >= cfg.scaleOut
        ? 1
        : util <= cfg.scaleIn && !this.window.at(-1)?.nodes[n.id]?.depth
          ? -1
          : 0;
    s.pressure = dir * Math.max(dt, dir * s.pressure + dt);
    const want = clamp(s.ready + dir);
    if (want !== s.ready && Math.abs(s.pressure) >= cfg.sustain) {
      s.desired = want;
      s.pressure = 0;
      s.activeAt = this.time + (dir > 0 ? cfg.startup : 0);
      s.coolUntil = s.activeAt + cfg.cooldown;
      this.event(
        n,
        (dir > 0 ? "Sustained pressure" : "Low demand") +
          " → " +
          want +
          " desired",
      );
    }
  }
  tick(g: Graph) {
    if (this.paused) return;
    if (!this.time) this.seed = g.seed ?? 42;
    this.time += dt;
    const f = frame(),
      nodes = new Map(g.nodes.map((n) => [n.id, n])),
      cost = g.pricing ?? prices;
    const next: Batch[] = [];
    const feedback = (b: Batch, k: number, bad: boolean) => {
      for (const pass of b.passes) {
        const s = this.states.get(pass.id),
          n = nodes.get(pass.id);
        if (!s || !n || s.epoch !== pass.epoch) continue;
        const last = s.samples.at(-1);
        if (last?.time === this.time) {
          last.total += k;
          if (bad) last.bad += k;
        } else s.samples.push({ time: this.time, total: k, bad: bad ? k : 0 });
      }
    };
    const lose = (id: string, b: Batch, k: number) => {
      if (!k) return;
      feedback(b, k, true);
      if (f.nodes[id]) f.nodes[id].drops += k;
      if (b.read && b.attempt < (g.retries ?? 0) && nodes.has(b.origin)) {
        const delay =
          dt +
          Math.floor(
            Math.min(
              10000,
              (g.backoff ?? 100) * 2 ** b.attempt * (0.5 + this.random()),
            ),
          );
        const retry = Math.min(
          k,
          Math.max(
            0,
            Math.floor((this.generated * (g.budget ?? 20)) / 100) -
              this.retries,
          ),
        );
        if (retry && this.time + delay - b.born < g.timeout) {
          next.push({
            ...b,
            count: retry,
            due: this.time + delay,
            attempt: b.attempt + 1,
            to: b.origin,
            from: "",
            passes: [],
            partition: undefined,
          });
          this.retries += retry;
          this.attempts += retry;
          k -= retry;
        }
      }
      this.failed += k;
      f.lost += k;
    };
    for (const n of g.nodes) {
      f.nodes[n.id] = metrics();
      if (!this.states.has(n.id) && !offline(n, g))
        this.states.set(n.id, state());
    }
    for (const [id, s] of this.states) {
      const n = nodes.get(id);
      if (!n || offline(n, g)) {
        for (const b of s.fifo) lose(id, b, b.count);
        this.states.delete(id);
        continue;
      }
      if (n.type === "Circuit breaker") {
        while (s.samples.length && s.samples[0].time <= this.time - 1000)
          s.samples.shift();
        const total = s.samples.reduce((a, v) => a + v.total, 0),
          bad = s.samples.reduce((a, v) => a + v.bad, 0);
        let mode = s.breaker;
        if (
          mode === "closed" &&
          total >= (n.samples ?? defaults.samples) &&
          bad * 100 >= total * (n.threshold ?? defaults.threshold)
        )
          mode = "open";
        else if (mode === "open" && this.time >= s.until) mode = "half-open";
        else if (mode === "half-open" && total) mode = bad ? "open" : "closed";
        if (mode !== s.breaker) {
          s.breaker = mode;
          s.epoch++;
          s.samples = [];
          s.probe = false;
          s.until = this.time + (n.cooldown ?? defaults.cooldown);
          this.event(n, mode);
        }
      }
    }
    const clients = g.nodes.filter((n) => n.type === "Client");
    this.fraction += clients.length ? g.rate : 0;
    const count = (f.offered = Math.floor(this.fraction / 50));
    this.fraction %= 50;
    this.generated += count;
    this.attempts += count;
    clients.forEach((n, i) => {
      const k = fair(count, i, clients.length, this.generated - count),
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
            passes: [],
            origin: n.id,
            attempt: 0,
          });
    });
    for (const b of this.flights) {
      const s = this.states.get(b.to),
        m = f.nodes[b.to],
        n = nodes.get(b.to);
      if (this.time - b.born >= g.timeout) {
        lose(b.to, b, b.count);
        continue;
      }
      if (b.due > this.time && (s || (b.attempt && !b.from))) {
        next.push(b);
        continue;
      }
      if (!s || !n) {
        lose(b.to, b, b.count);
        continue;
      }
      m.input += b.count;
      s.depth += b.count;
      if (n.type === "Kafka") {
        const size = n.partitions ?? defaults.partitions;
        for (let i = 0; i < size; i++) {
          const count = fair(b.count, i, size, s.partitionCursor);
          if (count)
            s.fifo.push({ ...b, count, partition: i, arrival: this.time });
        }
        s.partitionCursor += b.count;
      } else s.fifo.push(b);
    }
    this.flights = next;
    // Replica membership is inferred once per primary, even when multiple
    // upstream APIs address the same primary and replica pair.
    const siblings = new Map<string, Set<string>>();
    for (const db of g.nodes)
      if (db.role === "primary") {
        const parents = new Set(
          g.edges.filter((e) => e.target === db.id).map((e) => e.source),
        );
        siblings.set(
          db.id,
          new Set(
            g.edges
              .filter(
                (e) =>
                  parents.has(e.source) &&
                  nodes.get(e.target)?.role === "replica",
              )
              .map((e) => e.target),
          ),
        );
      }
    for (const n of g.nodes) {
      const s = this.states.get(n.id),
        m = f.nodes[n.id];
      if (!s) continue;
      const cfg = { ...defaults, ...n };
      const all = g.edges.filter(
        (e) => e.source === n.id && nodes.has(e.target),
      );
      const healthy = all.filter((e) => this.states.has(e.target));
      let targets =
        n.type === "Load balancer" || n.type === "Kafka" ? healthy : all;
      if (n.type === "DNS") {
        if (this.time >= s.refresh || !all.some((e) => e.target === s.dns)) {
          const endpoint =
            healthy.sort(
              (a, b) =>
                transit(g, n, nodes.get(a.target)!) -
                transit(g, n, nodes.get(b.target)!),
            )[0]?.target ?? "";
          if (s.dns !== endpoint)
            this.event(
              n,
              endpoint
                ? "Routing to " + nodes.get(endpoint)!.name
                : "No healthy endpoint",
            );
          s.dns = endpoint;
          s.refresh = this.time + cfg.ttl;
        }
        targets = all.filter((e) => e.target === s.dns);
      }
      const replicated = targets.some((e) => nodes.get(e.target)?.role);
      const databases = (role: string) =>
        targets.filter(
          (e) =>
            this.states.has(e.target) && nodes.get(e.target)?.role === role,
        );
      const primaries = replicated ? databases("primary") : [],
        copies = replicated ? databases("replica") : [];
      this.resize(
        n,
        s,
        this.window.at(-1)?.nodes[n.id]?.util
          ? this.window.at(-1)!.nodes[n.id].util * 50
          : s.depth
            ? 100
            : 0,
      );
      const cap = n.capacity * s.ready;
      if (n.type !== "Client")
        this.costs.hour += (s.ready * cost.hour * dt) / 3600000;
      s.credit += cap;
      let room = Math.floor(s.credit / 50);
      s.credit %= 50;
      if (n.type === "Rate limiter") {
        s.tokens = Math.min(
          cfg.burst,
          (s.tokens ?? cfg.burst) + n.capacity / 50,
        );
        room = Math.floor(s.tokens);
      }
      const keep: Batch[] = [];
      for (const b of s.fifo) {
        const age = this.time - b.born;
        const expired =
          n.type === "Kafka" &&
          this.time - (b.arrival ?? b.born) >= cfg.retention;
        if (expired || age >= g.timeout) {
          if (expired) m.expired += b.count;
          lose(n.id, b, b.count);
          s.depth -= b.count;
          continue;
        }
        if (
          (n.type === "Kafka" && !targets.length) ||
          (!room && n.type !== "Rate limiter")
        ) {
          keep.push(b);
          continue;
        }
        let k = Math.min(room, b.count);
        if (n.type === "Rate limiter") {
          const excess = b.count - k;
          m.throttled += excess;
          lose(n.id, b, excess);
          b.count -= excess;
          s.depth -= excess;
          s.tokens! -= k;
        }
        room -= k;
        s.depth -= k;
        b.count -= k;
        if (b.count) keep.push(b);
        if (!k) continue;
        if (n.type === "Circuit breaker") {
          const passed =
            s.breaker === "closed"
              ? k
              : s.breaker === "half-open" && !s.probe
                ? 1
                : 0;
          lose(n.id, b, k - passed);
          if (!passed) continue;
          k = passed;
          s.probe = true;
        }
        m.rate += k;
        let done =
          n.type === "Database" || (n.type === "Worker" && !targets.length)
            ? k
            : 0;
        if (n.type === "Database") {
          if (n.role === "replica" && !b.read) {
            lose(n.id, b, k);
            continue;
          }
          if (n.role === "replica" && s.lastWrite > this.time) m.stale += k;
          if (n.role === "primary" && !b.read) {
            for (const id of siblings.get(n.id) ?? []) {
              const db = nodes.get(id)!,
                other = this.states.get(id);
              if (other) {
                other.lastWrite =
                  this.time + (db.lag ?? defaults.lag) + transit(g, n, db);
                this.replication += k;
              }
            }
          }
        }
        if ((n.type === "Redis cache" || n.type === "CDN") && b.read) {
          m.reads += k;
          done = this.split(k, n.ratio);
          m.hits += done;
        }
        if (done) {
          feedback(b, done, false);
          this.success += done;
          f.ok += done;
          f.ages.set(age + dt, (f.ages.get(age + dt) || 0) + done);
        }
        let rest = k - done;
        if (!rest) continue;
        let routes: Link[] = targets;
        if (replicated)
          routes = b.read && copies.length ? copies : primaries.slice(0, 1);
        if (n.type === "Kafka")
          routes = [
            targets[((b.partition ?? 0) % cfg.partitions) % targets.length],
          ];
        const routed =
          n.type === "Circuit breaker"
            ? { ...b, passes: [...b.passes, { id: n.id, epoch: s.epoch }] }
            : b;
        if (!routes.length) {
          lose(n.id, routed, rest);
          continue;
        }
        const hot = n.type === "Shard router" ? this.split(rest, cfg.skew) : 0;
        rest -= hot;
        routes.forEach(({ target }, i) => {
          const num =
            fair(rest, i, routes.length, s.cursor) + (i === 0 ? hot : 0);
          if (!num) return;
          const key = n.id + ">" + target,
            dest = nodes.get(target)!;
          if ((n.region ?? "East") !== (dest.region ?? "East"))
            this.costs.transfer += (num * cost.transfer) / 1e6;
          f.flows[key] = (f.flows[key] || 0) + num;
          next.push({
            ...routed,
            count: num,
            from: n.id,
            to: target,
            due: this.time + dt + g.network + dest.delay + transit(g, n, dest),
          });
        });
        s.cursor += rest;
      }
      s.fifo = keep;
      let overflow = 0;
      while (s.depth > n.buffer) {
        const last = s.fifo.at(-1)!,
          k = Math.min(last.count, s.depth - n.buffer);
        overflow += k;
        lose(n.id, last, k);
        last.count -= k;
        s.depth -= k;
        if (!last.count) s.fifo.pop();
      }
      m.depth = s.depth;
      m.admitted = Math.max(0, m.input - overflow);
      m.util = cap ? (m.rate * 100) / cap : m.input || s.depth ? 2 : 0;
      this.costs.requests += (cost.requests * m.rate) / 1e6;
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
    const nodes = Object.fromEntries(
      g.nodes.map((n) => {
        const s = this.states.get(n.id);
        const lag: number[] =
          n.type === "Kafka"
            ? Array(n.partitions ?? defaults.partitions).fill(0)
            : [];
        if (lag.length && s)
          for (const b of s.fifo)
            lag[(b.partition ?? 0) % lag.length] += b.count;
        return [
          n.id,
          {
            ...sum.nodes[n.id],
            lag,
            ready: s?.ready ?? 0,
            desired: s?.desired ?? 0,
            breaker: s?.breaker ?? "closed",
          },
        ];
      }),
    );
    const total = this.costs.hour + this.costs.requests + this.costs.transfer;
    return {
      cost: {
        ...this.costs,
        total,
        monthly: this.time ? (total * 730 * 3600000) / this.time : 0,
        perMillion: this.success ? (total * 1e6) / this.success : null,
      },
      attempts: this.attempts,
      retries: this.retries,
      replication: this.replication,
      events: [...this.events],
      time: this.time,
      generated: this.generated,
      success: this.success,
      failed: this.failed,
      pending,
      offered: Math.round(sum.offered * scale),
      ok: Math.round(sum.ok * scale),
      error: (100 * sum.lost) / Math.max(1, sum.ok + sum.lost),
      nodes,
      flows: sum.flows,
      depth: values.reduce((a, b) => a + b.depth, 0),
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      health: sum.lost
        ? "Critical"
        : g.nodes.some((n) => offline(n, g)) ||
            values.some((m) => m.util >= 90 || m.depth)
          ? "Warning"
          : sum.offered
            ? "Healthy"
            : "Idle",
    };
  }
}
export type Snapshot = ReturnType<Engine["snapshot"]>;
