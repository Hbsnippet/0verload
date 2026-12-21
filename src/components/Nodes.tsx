import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import {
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
  "API server": Server,
  "Load balancer": Network,
  Database: Database,
  "Redis cache": Layers,
  "Message queue": Layers3,
  Worker: Cpu,
};
export const colors = {
  Client: "#60a5fa",
  "API server": "#34d399",
  "Load balancer": "#ab92ff",
  Database: "#fbbf24",
  "Redis cache": "#fb7185",
  "Message queue": "#22d3ee",
  Worker: "#f97316",
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export function actions(n: Item) {
  return (
    <div className="flex gap-1 nodrag" onClick={(e) => e.stopPropagation()}>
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
  const state = n.down
    ? "Offline"
    : m?.drops
      ? "Dropping"
      : m?.depth
        ? "Queued"
        : pct >= 90
          ? "Busy"
          : "Healthy";
  const color =
    n.down || m?.drops
      ? "var(--red)"
      : pct >= 90 || m?.depth
        ? "var(--amber)"
        : "var(--green)";
  return (
    <article
      className="nodecard"
      style={{ borderColor: state !== "Healthy" ? color : undefined }}
    >
      {n.type !== "Client" && (
        <Handle
          type="target"
          position={innerWidth <= 600 ? Position.Top : Position.Left}
        />
      )}
      <div className="flex items-center gap-2">
        <Icon size={21} color={colors[n.type]} />
        <strong className="truncate">{n.name}</strong>
      </div>
      <div className="flex justify-between mono">
        <span>
          {fmt(m?.rate || 0)}
          <small> rps</small>
        </span>
        <span>{pct}%</span>
      </div>
      <div className="bar">
        <div style={{ width: pct + "%", background: color }} />
      </div>
      <div className="flex items-center justify-between">
        <small style={{ color }}>● {state}</small>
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
