import {
  Activity,
  ChartNoAxesCombined,
  ArrowDownToLine,
  CircleCheck,
  Timer,
  TriangleAlert,
  Layers,
  ChevronUp,
  ListFilter,
  X,
} from "lucide-react";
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
const signals = {
  offered: ArrowDownToLine,
  ok: CircleCheck,
  p95: Timer,
  error: TriangleAlert,
  depth: Layers,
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

function Signal({
  metric,
  reading,
}: {
  metric: Metric;
  reading?: number | null;
}) {
  const Icon = signals[metric];
  return (
    <div className={metric === "ok" ? "completed" : ""}>
      <div
        className="chart-label"
        title={
          metric === "p95"
            ? "Estimated 95th percentile latency"
            : labels[metric]
        }
      >
        <Icon aria-hidden color={palette[metric]} strokeWidth={2} />
        {labels[metric]}
      </div>
      <b>{value(metric, reading)}</b> <small>{units[metric]}</small>
    </div>
  );
}

// Markers use CSS pixels so the active point stays round on every chart width.
function level(n: number, max: number) {
  return 31 - (26 * n) / max;
}

// Pin the sampled window while the worker continues to publish new readings.
function Detail({
  metric,
  samples,
  close,
}: {
  metric: Metric;
  samples: Snapshot[];
  close: () => void;
}) {
  const [active, select] = useState(metric);
  const [index, seek] = useState(samples.length - 1);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const current = samples[index];
  const first = samples[0].time;
  const span = Math.max(1, samples[samples.length - 1].time - first);
  const x = (s: Snapshot) => ((s.time - first) * 600) / span;
  const peak = Math.max(0, ...samples.map((s) => s[active] ?? 0));
  const y = (n: number) => 144 - (132 * n) / Math.max(1, peak);
  let path = "",
    pen = "M";
  for (const sample of samples) {
    const n = sample[active];
    if (n == null) {
      pen = "M";
      continue;
    }
    path += pen + x(sample) + "," + y(n);
    pen = "L";
  }
  const time = (s: Snapshot) => (s.time / 1000).toFixed(2) + "s";
  const reading = current[active];
  function inspect(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = first + (span * (e.clientX - box.left)) / box.width;
    seek(
      samples.reduce(
        (best, s, i) =>
          Math.abs(s.time - t) < Math.abs(samples[best].time - t) ? i : best,
        0,
      ),
    );
  }
  return (
    <dialog
      ref={dialog}
      className="signal-detail"
      aria-label="Metric history"
      onClose={close}
    >
      <div className="detail-heading">
        <strong>Metric history</strong>
        <button title="Close history" onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <div className="signal-tabs">
        {(["offered", ...chartKeys] as const).map((key) => (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => select(key)}
          >
            {labels[key]}
          </button>
        ))}
      </div>
      <div className="detail-heading">
        <div>
          <b>{value(active, reading)}</b> <small>{units[active]}</small>
        </div>
        <span className="mono">{time(current)}</span>
      </div>
      <svg
        className="detail-graph"
        role="img"
        aria-label={labels[active] + " history"}
        viewBox="0 0 600 156"
        preserveAspectRatio="none"
        onPointerDown={inspect}
        onPointerMove={inspect}
      >
        {[12, 45, 78, 111, 144].map((h) => (
          <path
            key={h}
            stroke="var(--edge)"
            opacity=".5"
            strokeDasharray="2 5"
            d={`M0 ${h}h600`}
          />
        ))}
        <path
          d={path}
          fill="none"
          stroke={palette[active]}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path
          stroke="var(--mute)"
          strokeDasharray="4 3"
          d={`M${x(current)} 0v156`}
        />
        {reading != null && (
          <circle
            cx={x(current)}
            cy={y(reading)}
            r={4}
            fill={palette[active]}
            stroke="var(--panel)"
            strokeWidth={1.5}
          />
        )}
      </svg>
      <input
        aria-label="Inspect sample"
        aria-valuetext={time(current)}
        type="range"
        min={0}
        max={samples.length - 1}
        value={index}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <div className="detail-heading">
        <small>{time(samples[0])}</small>
        <small>Captured window</small>
        <small>{time(samples[samples.length - 1])}</small>
      </div>
    </dialog>
  );
}

function Charts({
  pin,
  history,
  events,
}: {
  pin: (selection: { metric: Metric; samples: Snapshot[] }) => void;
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
      path += pen + x(s.time).toFixed(2) + "," + level(n, max).toFixed(2);
      pen = "L";
    }
    return (
      <g key={key}>
        {key === "ok" && path ? (
          <>
            <defs>
              <pattern
                id="completed-dots"
                width="4"
                height="5.5"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1.26" fill={palette.ok} />
              </pattern>
            </defs>
            <path d={path + "L300 31H0Z"} fill="url(#completed-dots)" />
          </>
        ) : (
          key !== "offered" &&
          key !== "p95" &&
          path && (
            <>
              <defs>
                <linearGradient id={`wash-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={palette[key]} stopOpacity=".16" />
                  <stop
                    offset="1"
                    stopColor={palette[key]}
                    stopOpacity=".025"
                  />
                </linearGradient>
              </defs>
              <path d={path + "L300 31H0Z"} fill={`url(#wash-${key})`} />
            </>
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
    <>
      <div className="metrics" onPointerLeave={() => scrub(undefined)}>
        {chartKeys.map((key) => {
          const peak = Math.max(
            0,
            ...history.map((s) =>
              key === "ok" ? Math.max(s.ok, s.offered) : (s[key] ?? 0),
            ),
          );
          const max = Math.max(1, peak);
          const series: Metric[] = key === "ok" ? ["offered", "ok"] : [key];
          return (
            <section
              key={key}
              role="button"
              aria-label={"Inspect " + labels[key] + " history"}
              aria-haspopup="dialog"
              tabIndex={0}
              onClick={() => {
                scrub(undefined);
                if (history.length) pin({ metric: key, samples: history });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.currentTarget.click();
                }
              }}
              onPointerMove={(e) => {
                const box = e.currentTarget
                  .querySelector(".signal-plot")!
                  .getBoundingClientRect();
                scrub(
                  Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
                );
              }}
              onPointerCancel={() => scrub(undefined)}
              onPointerUp={(e) => {
                if (e.pointerType === "touch") scrub(undefined);
              }}
            >
              <div className="series">
                {series.map((k) => (
                  <Signal key={k} metric={k} reading={shown?.[k]} />
                ))}
                {cursor != null && shown ? (
                  <time>{(shown.time / 1000).toFixed(1)}s</time>
                ) : key !== "ok" && peak > 0 ? (
                  <span
                    className="chart-peak"
                    title="Highest reading in this window"
                  >
                    Max {value(key, peak)} {units[key]}
                  </span>
                ) : null}
              </div>
              <div className="signal-plot">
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
                    d="M0 5H300 M0 18H300 M0 31H300"
                    stroke="var(--line)"
                    opacity=".94"
                    strokeDasharray="1 4"
                    strokeLinecap="round"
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
                    <path
                      d={"M" + x(shown.time) + " 0v35"}
                      stroke="var(--ink)"
                    />
                  )}
                </svg>
                {shown &&
                  series.map((k) => {
                    const n = shown[k];
                    return n == null ? null : (
                      <span
                        key={k}
                        aria-hidden
                        className="sample-point"
                        style={{
                          left: x(shown.time) / 3 + "%",
                          top: (level(n, max) / 36) * 100 + "%",
                          background: palette[k],
                        }}
                      />
                    );
                  })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
export function Telemetry() {
  const [pinned, pin] = useState<{ metric: Metric; samples: Snapshot[] }>();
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
      {pinned && <Detail {...pinned} close={() => pin(undefined)} />}
      <Charts history={history} events={events} pin={pin} />
      <div className="strip">
        <button
          className="dashboard-trigger"
          disabled={!history.length}
          onClick={() => pin({ metric: "offered", samples: history })}
        >
          <ChartNoAxesCombined />
          Dashboard
        </button>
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
