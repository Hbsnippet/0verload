import { Activity, ChevronUp, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { live } from "../stores";
import { fmt } from "./Nodes";
export function Health() {
  const health = live((x) => x.s?.health) || "Idle";
  return (
    <span
      className="health"
      style={{
        color:
          health === "Critical"
            ? "var(--red)"
            : health === "Warning"
              ? "var(--amber)"
              : "var(--green)",
      }}
    >
      <Activity size={16} />
      {health}
    </span>
  );
}
export function Telemetry() {
  const { history, events, s } = live();
  const [open, toggle] = useState(false);
  return (
    <footer>
      <div className="metrics">
        {(["offered", "ok", "p95", "error", "depth"] as const).map((key, i) => {
          const values = history.map((v) => v[key] || 0),
            max = Math.max(1, ...values),
            v = s?.[key],
            color = ["#60A5FA", "#34D399", "#a594ff", "#f87171", "#fbbf24"][i];
          const path = values
            .map(
              (y, j) =>
                (j ? "L" : "M") +
                (120 - values.length + j) +
                "," +
                (29 - (y / max) * 25),
            )
            .join(" ");
          return (
            <section key={key}>
              <label>
                {
                  ["Offered", "Successful", "Est. p95", "Error rate", "Queued"][
                    i
                  ]
                }
              </label>
              <div>
                <b>{v == null ? "—" : i === 3 ? v.toFixed(2) : fmt(v)}</b>{" "}
                <small>{["rps", "rps", "ms", "%", "req"][i]}</small>
              </div>
              <svg viewBox="0 0 120 32" preserveAspectRatio="none">
                <path
                  d={
                    path
                      ? path + " L119 32 H" + (120 - values.length) + " Z"
                      : ""
                  }
                  fill={color}
                  opacity=".09"
                />
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </section>
          );
        })}
      </div>
      <div className="strip">
        <button onClick={() => toggle(!open)}>
          <TriangleAlert size={15} /> Incidents ({events.length}){" "}
          <ChevronUp size={14} />
        </button>
        <span className="truncate">{events[0]}</span>
        <span className="ml-auto">Failed {fmt(s?.failed || 0)}</span>
        <span>
          Est. p50 / p99 {s?.p50 || "—"} / {s?.p99 || "—"} ms
        </span>
      </div>
      {open && (
        <aside className="drawer">
          {events.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </aside>
      )}
    </footer>
  );
}
