import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import {
  Globe,
  Cloud,
  Waypoints,
  Gauge,
  Unplug,
  Split,
  ListTree,
  Monitor,
  Network,
  Database,
  Server,
  Layers,
  Layers3,
  Cpu,
  Power,
  CopyPlus,
} from "lucide-react";
import { live, edit, useDoc } from "../stores";
import { replica } from "../templates";
import type { Item } from "../schemas";
export const icons = {
  Client: Monitor,
  DNS: Globe,
  CDN: Cloud,
  "API gateway": Waypoints,
  "Rate limiter": Gauge,
  "Circuit breaker": Unplug,
  "Shard router": Split,
  Kafka: ListTree,
  "API server": Server,
  "Load balancer": Network,
  Database: Database,
  "Redis cache": Layers,
  "Message queue": Layers3,
  Worker: Cpu,
};
export const colors = {
  Client: "var(--blue)",
  DNS: "var(--purple)",
  CDN: "var(--blue)",
  "API gateway": "var(--purple)",
  "Rate limiter": "var(--amber)",
  "Circuit breaker": "var(--red)",
  "Shard router": "var(--blue)",
  Kafka: "var(--amber)",
  "API server": "var(--blue)",
  "Load balancer": "var(--purple)",
  Database: "var(--amber)",
  "Redis cache": "var(--red)",
  "Message queue": "var(--green)",
  Worker: "var(--green)",
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export function actions(n: Item) {
  return (
    <div className="flex gap-1 nodrag node-actions" onClick={(e) => e.stopPropagation()}>
      <button
        title={(n.down ? "Restore " : "Kill ") + n.name}
        onClick={() =>
          edit((g) => (g.nodes.find((a) => a.id === n.id)!.down = !n.down))
        }
      >
        <Power size={15} />
        {n.down ? "Restore" : "Kill"}
      </button>
      {n.type === "API server" && (
        <button
          title={"Scale " + n.name}
          onClick={() => edit((g) => replica(g, n.id), true)}
        >
          <CopyPlus size={15} />
          Scale
        </button>
      )}
    </div>
  );
}
export const Card = memo(function Card({ data: n }: NodeProps<Node<Item>>) {
  const m = live((x) => x.s?.nodes[n.id]),
    demo = useDoc((d) => !!d.demo);
  const Icon = icons[n.type],
    pct = Math.round(m?.util || 0);
  const targets = useDoc(
    ({ g }) =>
      g.edges.filter(
        (e) =>
          e.source === n.id &&
          g.nodes.some(
            (t) =>
              t.id === e.target &&
              !t.down &&
              !g.outages?.includes(t.region ?? "East"),
          ),
      ).length,
  );
  const down = useDoc(
    ({ g }) => n.down || g.outages?.includes(n.region ?? "East"),
  );
  const detail =
    n.type === "Load balancer" || n.type === "DNS"
      ? targets + " live targets"
      : n.type === "Redis cache" || n.type === "CDN"
        ? m?.reads
          ? fmt((100 * m.hits) / m.reads) + "% hits"
          : "No reads"
        : n.type === "Client"
          ? "Demand"
          : n.type === "API server"
            ? null
            : fmt(m?.depth || 0) + " queued";
  const state = down
    ? "Offline"
    : m?.drops
      ? "Dropping"
      : m?.depth
        ? "Queued"
        : pct >= 90
          ? "Busy"
          : "Healthy";
  const color =
    down || m?.drops
      ? "var(--red)"
      : pct >= 90 || m?.depth
        ? "var(--amber)"
        : "var(--green)";
  return (
    <article
      className="nodecard"
      data-state={state}
      title={
        n.name +
        " · " +
        state +
        (down ? (n.down ? " · manually stopped" : " · regional outage") : "")
      }
      style={{ borderColor: state !== "Healthy" ? color : undefined }}
    >
      {n.type !== "Client" && (
        <Handle
          type="target"
          position={innerWidth <= 600 ? Position.Top : Position.Left}
        />
      )}
      <div className="flex items-center gap-2">
        <span className="module-icon" style={{ background: colors[n.type] }}>
          <Icon size={16} strokeWidth={2} />
        </span>
        <strong className="truncate">{n.name}</strong>
        <i className="led" style={{ background: color }} />
      </div>
      <div className="reading flex justify-between mono">
        <span>
          {fmt((n.type === "Client" ? m?.input : m?.rate) || 0)}
          <small> rps</small>
        </span>
        <small>{pct}%</small>
      </div>
      <div className="bar" title={pct + "% capacity used"}>
        <div style={{ width: pct + "%", background: color }} />
      </div>
      <div className="flex items-center justify-between">
        <small style={{ color }}>{state}</small>
        <small>{detail}</small>
        {!demo && n.type === "API server" && actions(n)}
      </div>
      {n.type !== "Database" && (
        <Handle
          type="source"
          position={innerWidth <= 600 ? Position.Bottom : Position.Right}
        />
      )}
    </article>
  );
});
