import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, X } from "lucide-react";
import { kinds, type Graph, type Kind } from "../schemas";
import { canInsert, layout, splitRoute } from "../templates";
import { doc, edit } from "../stores";
import { ModuleMark } from "./ModuleMark";
import "./route-picker.css";

export type RouteChoice = { index: number; type?: Kind };
const descriptions: Partial<Record<Kind, string>> = {
  "Load balancer":
    "Sends requests to healthy targets. Use Scale on the API to add another target.",
  "Redis cache":
    "Serves read hits here. Misses and writes continue downstream.",
  CDN: "Serves cached reads here and forwards misses to the origin.",
  "Rate limiter": "Rejects excess traffic before it reaches the next service.",
  "API gateway": "Adds a gateway hop before requests reach the next service.",
  DNS: "Chooses a healthy endpoint when its cached decision expires.",
  "Message queue": "Buffers jobs until a worker can process them.",
  Kafka: "Distributes work across partitions for downstream workers.",
  "Circuit breaker":
    "Stops forwarding requests when downstream failures trip the breaker.",
  "Shard router":
    "Distributes traffic across shards. Add more targets to split the load.",
};

export function RoutePicker({
  g,
  choice,
  close,
  standalone,
}: {
  g: Graph;
  choice: RouteChoice;
  close: () => void;
  standalone: (type: Kind) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(choice.index);
  const [preferred, prefer] = useState(choice.type);
  const edge = g.edges[index];
  const options = kinds.filter((k) => canInsert(g, edge, k));
  const get = (id: string) => g.nodes.find((n) => n.id === id)!;
  const from = get(edge.source),
    to = get(edge.target);
  const suggested: Kind =
    to.type === "Database"
      ? "Redis cache"
      : to.type === "API server" && from.type !== "Load balancer"
        ? "Load balancer"
        : "API gateway";
  const type = preferred && options.includes(preferred) ? preferred : suggested;
  const stacked =
    type === "Load balancer" && (from.type === type || to.type === type);
  const full = g.nodes.length >= 64 || g.edges.length >= 256;
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function apply() {
    if (doc().g !== g || doc().demo || full || !options.includes(type)) return;
    edit((next) => {
      splitRoute(next, edge, type);
      layout(next);
    }, true);
    close();
  }
  return (
    <dialog
      className="route-picker"
      aria-labelledby="route-heading"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <strong id="route-heading">Insert on route</strong>
          <button aria-label="Close route picker" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <label>
          Current connection
          <select
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {g.edges.map((link, i) => (
              <option key={i} value={i}>
                {i + 1}. {get(link.source).name} → {get(link.target).name}
              </option>
            ))}
          </select>
        </label>
        {!options.length ? (
          <p>
            Keep queue connections and database replication groups together.
            Choose another connection.
          </p>
        ) : (
          <>
            <section aria-label="Proposed route">
              <div>
                <ModuleMark type={from.type} size={23} />
                {from.name}
              </div>
              <ArrowDown size={16} />
              <div>
                <ModuleMark type={type} size={23} />
                <select
                  aria-label="Component to insert"
                  value={type}
                  onChange={(e) => prefer(e.target.value as Kind)}
                >
                  {options.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </div>
              <ArrowDown size={16} />
              <div>
                <ModuleMark type={to.type} size={23} />
                {to.name}
              </div>
            </section>
            <p>
              {stacked
                ? "This route already has a load balancer. To share traffic with another API server, use Scale on an API instead."
                : (descriptions[type] ??
                  "Processes requests before passing them to the next service.")}
            </p>
            <small>
              {full
                ? "Canvas limit reached. Free one node and one link to insert."
                : "Requests already on this wire finish their trip. New requests take the updated path."}
            </small>
          </>
        )}
        <footer>
          {choice.type ? (
            <button
              onClick={() => {
                close();
                standalone(options.length ? type : choice.type!);
              }}
            >
              Add unconnected
            </button>
          ) : (
            <button onClick={close}>Cancel</button>
          )}
          <button
            className="primary"
            disabled={full || !options.length}
            onClick={apply}
          >
            Insert &amp; reroute
          </button>
        </footer>
      </div>
    </dialog>
  );
}
