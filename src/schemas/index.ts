import { z } from "zod";
export const kinds = [
  "Client",
  "Load balancer",
  "API server",
  "Database",
  "Redis cache",
  "Message queue",
  "Worker",
] as const;
export type Kind = (typeof kinds)[number];
const num = (max = 1e6) => z.number().int().min(0).max(max);
const id = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,50}$/)
  .refine((s) => !(s in Object.prototype));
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
});
export type Item = z.infer<typeof item>;
export type Link = { source: string; target: string };
const schema = z.object({
  version: z.literal(1),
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
    (a.type === "Message queue" && b.type !== "Worker")
  )
    return "Invalid direction or queue destination";
  if (g.edges.some((e) => e.source === source && e.target === target))
    return "Duplicate route";
  const seen = new Set([target]);
  for (const s of seen)
    for (const e of g.edges) if (e.source === s) seen.add(e.target);
  if (seen.has(source)) return "Cycles are unsupported";
}
export const documentSchema = schema.refine(
  (g) =>
    new Set(g.nodes.map((n) => n.id)).size === g.nodes.length &&
    g.edges.every((e, i) => !issue({ ...g, edges: g.edges.slice(0, i) }, e)),
);
