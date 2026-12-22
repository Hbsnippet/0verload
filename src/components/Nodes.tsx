import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { ModuleMark } from "./ModuleMark";
import { Power, CopyPlus } from "lucide-react";
import { live, edit, useDoc } from "../stores";
import { replica } from "../templates";
import type { Item } from "../schemas";
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export function actions(n: Item) {
  return (
    <div
      className="flex gap-1 nodrag node-actions"
      onClick={(e) => e.stopPropagation()}
    >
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
  const reads = useDoc((d) => d.g.reads);
  const pct = Math.round(m?.util || 0);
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
          ? reads + "% reads"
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
      <div className="module-heading">
        <ModuleMark type={n.type} size={38} />
        <div>
          <strong className="truncate">{n.name}</strong>
          <small className="module-state" style={{ color }}>
            <i className="led" />
            {state}
          </small>
        </div>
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
      <div className="module-foot">
        {detail ? (
          <>
            <small>
              {n.type === "Client"
                ? "Read mix"
                : n.type === "Load balancer" || n.type === "DNS"
                  ? "Routing"
                  : n.type === "Redis cache" || n.type === "CDN"
                    ? "Cache"
                    : "Buffer"}
            </small>
            <small>{detail}</small>
          </>
        ) : !demo ? (
          actions(n)
        ) : (
          <>
            <small>Capacity</small>
            <small>{fmt(n.capacity)} rps</small>
          </>
        )}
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
