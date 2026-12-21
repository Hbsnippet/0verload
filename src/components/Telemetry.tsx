import { Activity, ChevronUp, ListFilter, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { live, useDoc } from "../stores";
import type { Snapshot } from "../engine";
import { fmt } from "./Nodes";
import { measure, windows, type Counters } from "./comparison";
import "./telemetry.css";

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

const chartKeys = ["ok", "p95", "error", "depth"] as const;
type Metric = (typeof chartKeys)[number] | "offered";
const palette = {
  offered: "var(--blue)",
  ok: "var(--green)",
  p95: "var(--purple)",
  error: "var(--red)",
  depth: "var(--amber)",
};
const labels = {
  ok: "Completed",
  offered: "Demand",
  p95: "Est. p95",
  error: "Error rate",
  depth: "Backlog",
};
const units = {
  ok: "rps",
  offered: "rps",
  p95: "ms",
  error: "%",
  depth: "req",
};
function value(key: Metric, n?: number | null) {
  return n == null ? "—" : key === "error" ? n.toFixed(2) : fmt(n);
}

function Compare({ samples }: { samples: Counters[] }) {
  return (
    <div className="replay-results">
      <h3>Steady windows · 3s each</h3>
      {windows.map((w) => {
        const before = measure(samples, w.before),
          after = measure(samples, w.after);
        return (
          <div key={w.fix}>
            <strong>
              {w.cause} → {w.fix}
            </strong>
            <div>
              {w.before / 1000}–{w.before / 1000 + 3}s vs {w.after / 1000}–
              {w.after / 1000 + 3}s
            </div>
            {before && after ? (
              <div className="mono">
                {fmt(before.rate)} → {fmt(after.rate)} rps (
                {after.rate >= before.rate ? "+" : ""}
                {fmt(after.rate - before.rate)})<br />
                {before.error.toFixed(1)} → {after.error.toFixed(1)}% errors (
                {(after.error - before.error).toFixed(1)} pp)
              </div>
            ) : (
              <div>Insufficient data · requires both windows</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Charts({
  history,
  events,
}: {
  history: Snapshot[];
  events: string[];
}) {
  const [position, scrub] = useState<number>();
  const latest = history.at(-1);
  const start = history[0]?.time ?? 0;
  const span = Math.max(1, (latest?.time ?? 0) - start);
  const x = (t: number) => ((t - start) * 300) / span;
  const cursor = position == null ? undefined : start + span * position;
  const shown =
    cursor == null
      ? latest
      : history.reduce<Snapshot | undefined>(
          (best, s) =>
            !best || Math.abs(cursor - s.time) < Math.abs(cursor - best.time)
              ? s
              : best,
          undefined,
        );
  const markers = events
    .map((e) => parseFloat(e) * 1000)
    .filter((t) => t >= start && t <= start + span);
  function trace(key: Metric, max: number) {
    let pen = "M",
      path = "";
    for (const s of history) {
      const n = s[key];
      if (n == null) {
        pen = "M";
        continue;
      }
      path +=
        pen + x(s.time).toFixed(2) + "," + (32 - (27 * n) / max).toFixed(2);
      pen = "L";
    }
    return (
      <g key={key}>
        {key === "ok" && path ? (
          <>
            <defs>
              <pattern
                id="completed-dots"
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2.5" cy="2.5" r="1.45" fill={palette.ok} />
              </pattern>
            </defs>
            <path d={path + "L300 35H0Z"} fill="url(#completed-dots)" />
          </>
        ) : (
          key !== "offered" &&
          key !== "p95" &&
          path && (
            <path d={path + "L300 35H0Z"} fill={palette[key]} opacity=".065" />
          )
        )}
        <path
          stroke={palette[key]}
          strokeDasharray={key === "offered" ? "4 4" : undefined}
          strokeWidth={key === "ok" ? 1 : 1.7}
          fill="none"
          d={path}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return (
    <div className="metrics" onPointerLeave={() => scrub(undefined)}>
      {chartKeys.map((key) => {
        const max = Math.max(
          1,
          ...history.map((s) =>
            key === "ok" ? Math.max(s.ok, s.offered) : (s[key] ?? 0),
          ),
        );
        const series: Metric[] = key === "ok" ? ["offered", "ok"] : [key];
        return (
          <section
            key={key}
            onPointerMove={(e) => {
              const box = e.currentTarget
                .querySelector("svg")!
                .getBoundingClientRect();
              scrub(
                Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
              );
            }}
            onPointerCancel={() => scrub(undefined)}
          >
            <div className="series">
              {series.map((k) => (
                <div key={k} className={k === "ok" ? "completed" : ""}>
                  <div className="chart-label">
                    <i style={{ background: palette[k] }} />
                    {labels[k]}
                  </div>
                  <b>{value(k, shown?.[k])}</b> <small>{units[k]}</small>
                </div>
              ))}
              {cursor != null && shown && key !== "ok" && (
                <time>{(shown.time / 1000).toFixed(1)}s</time>
              )}
            </div>
            <svg
              role="img"
              aria-label={
                labels[key] +
                " over " +
                (span / 1000).toFixed(1) +
                " simulated seconds"
              }
              viewBox="0 0 300 36"
              preserveAspectRatio="none"
            >
              <path
                d="M0 5H300 M0 18H300 M0 32H300"
                stroke="var(--line)"
                opacity=".62"
                strokeDasharray="3 4"
              />
              {series
                .slice()
                .reverse()
                .map((k) => trace(k, max))}
              {markers.map((t, i) => (
                <path
                  key={i}
                  d={"M" + x(t) + " 0v35"}
                  stroke="var(--mute)"
                  opacity=".68"
                  strokeDasharray="3 3"
                />
              ))}
              {shown && cursor != null && (
                <path d={"M" + x(shown.time) + " 0v35"} stroke="var(--ink)" />
              )}
            </svg>
          </section>
        );
      })}
    </div>
  );
}
export function Telemetry() {
  const { history, events, s } = live();
  const running = useDoc((d) => !!d.demo);
  const samples = useRef<Counters[]>([]);
  const [open, toggle] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(
    () =>
      live.subscribe(({ s }) => {
        if (!s) {
          samples.current = [];
          return;
        }
        if (
          useDoc.getState().demo &&
          samples.current.length < 600 &&
          samples.current.at(-1)?.time !== s.time
        ) {
          const { time, generated, success, failed } = s;
          samples.current.push({ time, generated, success, failed });
        }
      }),
    [],
  );
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  return (
    <footer className="telemetry">
      <Charts history={history} events={events} />
      <div className="strip">
        <button onClick={() => toggle(true)}>
          {running ? <ListFilter /> : <Activity />}
          {running ? "Compare windows" : "Timeline (" + events.length + ")"}
          <ChevronUp />
        </button>
        <span className="truncate">{events[0]}</span>
        <span className="ml-auto">Failed {fmt(s?.failed || 0)}</span>
        <span>
          Est. p50 / p99 {s?.p50 ?? "—"} / {s?.p99 ?? "—"} ms
        </span>
      </div>
      <dialog
        className="timeline-details"
        ref={dialog}
        aria-label="Timeline"
        onClose={() => toggle(false)}
      >
        <button
          className="float-right"
          title="Close timeline"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {open && running && <Compare samples={samples.current} />}
        <h3>Incident timeline</h3>
        <p>
          Generated {fmt(s?.generated || 0)} · Pending {fmt(s?.pending || 0)}
          <br />
          Completed {fmt(s?.success || 0)} · Failed {fmt(s?.failed || 0)}
          <br />
          Estimated p50 / p99 {s?.p50 ?? "—"} / {s?.p99 ?? "—"} ms
        </p>
        {events.map((e, i) => (
          <div key={i}>{e}</div>
        ))}
      </dialog>
    </footer>
  );
}
