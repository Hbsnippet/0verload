import { documentSchema, type Graph } from "../schemas";

// Reserve room for the origin and path inside an 8 KiB URL.
const prefix = "#ol=2.";
const maxURL = 8192;
const maxBytes = 5900;
export function anonymous(graph: Graph): Graph {
  const g = documentSchema.parse(graph);
  const ids = new Map(g.nodes.map(({ id }, i) => [id, "n" + (i + 1)]));
  return {
    ...g,
    name: "Shared experiment",
    seed: g.seed ?? 42,
    nodes: g.nodes.map((n, i) => ({
      ...n,
      id: ids.get(n.id)!,
      name: n.type + " " + (i + 1),
    })),
    edges: g.edges.map(({ source, target }) => ({
      source: ids.get(source)!,
      target: ids.get(target)!,
    })),
  };
}
const encoder = new TextEncoder();
export function shareURL(location: string, g: Graph) {
  const u = new URL(location);
  const raw = encoder.encode(JSON.stringify(anonymous(g)));
  if (raw.length > maxBytes) return null;
  const data = btoa(String.fromCharCode(...raw))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const link = u.origin + u.pathname + prefix + data;
  return encoder.encode(link).length <= maxURL ? link : null;
}
export function readFragment(hash: string): Graph {
  if (hash.length > maxURL || !hash.startsWith(prefix))
    throw Error("Invalid version or length");
  const payload = hash.slice(prefix.length);
  if (!/^[a-zA-Z0-9_-]+$/.test(payload)) throw Error("Malformed fragment");
  const raw = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
  if (raw.length > maxBytes) throw Error("Payload too large");
  const data = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    ),
  );
  if (data?.version !== 2 || typeof data.seed !== "number")
    throw Error("Missing version or seed");
  return documentSchema.parse(data);
}
