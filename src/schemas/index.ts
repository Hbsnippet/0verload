import { z } from "zod";
export const kinds = [
  "Client",
  "Load balancer",
  "API server",
  "Database",
  "Redis cache",
  "Message queue",
  "Worker",
  "DNS",
  "CDN",
  "API gateway",
  "Rate limiter",
  "Circuit breaker",
  "Shard router",
  "Kafka",
] as const;
export type Kind = (typeof kinds)[number];
const num = (max = 1e6) => z.number().int().min(0).max(max);
const id = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,50}$/)
  .refine((s) => !(s in Object.prototype));
export const regions = ["East", "West", "Europe"] as const;
export type Region = (typeof regions)[number];
export const defaults = {
  region: "East" as Region,
  lag: 100,
  skew: 70,
  partitions: 4,
  retention: 3000,
  ttl: 1000,
  burst: 1000,
  threshold: 50,
  samples: 20,
  cooldown: 1000,
  minReplicas: 1,
  maxReplicas: 1,
  scaleIn: 30,
  scaleOut: 80,
  startup: 500,
  sustain: 1000,
};
export const prices = { hour: 0.1, requests: 0.2, transfer: 0.09 };
export const delays = [
  [0, 60, 90],
  [60, 0, 150],
  [90, 150, 0],
];
const amount = z.number().min(0).max(1e6);
const item = z.object({
  id,
  type: z.enum(kinds),
  name: z.string().trim().min(1).max(32),
  x: z.number().min(-100000).max(100000),
  y: z.number().min(-100000).max(100000),
  capacity: num(),
  buffer: num(),
  delay: num(10000),
  ratio: num(100),
  down: z.boolean(),
  region: z.enum(regions).optional(),
  role: z.enum(["primary", "replica"]).optional(),
  lag: num(60000).optional(),
  skew: num(100).optional(),
  partitions: num(32).positive().optional(),
  retention: num(60000).positive().optional(),
  ttl: num(60000).optional(),
  burst: num().optional(),
  threshold: num(100).positive().optional(),
  samples: num().positive().optional(),
  cooldown: num(60000).optional(),
  minReplicas: num(64).positive().optional(),
  maxReplicas: num(64).positive().optional(),
  scaleIn: num(99).optional(),
  scaleOut: num(100).positive().optional(),
  startup: num(60000).optional(),
  sustain: num(60000).optional(),
});
export type Item = z.infer<typeof item>;
export type Link = { source: string; target: string };
const schema = z.object({
  version: z.literal(2),
  seed: num(4294967295).optional(),
  retries: num(5).optional(),
  backoff: num(10000).optional(),
  budget: num(100).optional(),
  outages: z.array(z.enum(regions)).max(3).optional(),
  latency: z
    .array(z.array(num(10000)).length(3))
    .length(3)
    .optional(),
  pricing: z
    .object({ hour: amount, requests: amount, transfer: amount })
    .optional(),
  name: z.string().min(1).max(64),
  nodes: z.array(item).max(64),
  edges: z.array(z.object({ source: id, target: id })).max(256),
  rate: num(100000),
  reads: num(100),
  network: num(10000),
  timeout: num(60000).positive(),
  speed: z.union([z.literal(0.5), z.literal(1), z.literal(2), z.literal(4)]),
});
export type Graph = z.infer<typeof schema>;
export function issue(g: Graph, { source, target }: Link) {
  const a = g.nodes.find((n) => n.id === source),
    b = g.nodes.find((n) => n.id === target);
  if (!a || !b) return "Missing endpoint";
  if (
    a.type === "Database" ||
    b.type === "Client" ||
    ((a.type === "Message queue" || a.type === "Kafka") && b.type !== "Worker")
  )
    return "Invalid direction or queue destination";
  if (g.edges.some((e) => e.source === source && e.target === target))
    return "Duplicate route";
  const seen = new Set([target]);
  for (const s of seen)
    for (const e of g.edges) if (e.source === s) seen.add(e.target);
  if (seen.has(source)) return "Cycles are unsupported";
}
const legacy = schema
  .pick({
    name: true,
    nodes: true,
    edges: true,
    rate: true,
    reads: true,
    network: true,
    timeout: true,
    speed: true,
  })
  .extend({ version: z.literal(1) });
export const documentSchema = z
  .union([
    schema,
    legacy.transform((g): Graph => ({ ...g, version: 2 as const, seed: 42 })),
  ])
  .refine(
    (g) =>
      g.nodes.every(
        (n) =>
          (!n.role || n.type === "Database") &&
          (n.minReplicas ?? 1) <= (n.maxReplicas ?? 1) &&
          (n.scaleIn ?? 30) < (n.scaleOut ?? 80),
      ) &&
      new Set(g.nodes.map((n) => n.id)).size === g.nodes.length &&
      g.edges.every((e, i) => !issue({ ...g, edges: g.edges.slice(0, i) }, e)),
  );
