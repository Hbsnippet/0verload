import { ArrowUpRight, Gauge, TriangleAlert } from "lucide-react";
import { live, useDoc } from "../stores";
import { fmt } from "./Nodes";

const chapters = [
  [0, "Baseline"],
  [3, "Surge"],
  [13, "Cache"],
  [24, "Outage"],
  [34, "Scale"],
] as const;

export function Chapters() {
  const sec = live(({ s }) => Math.min(45, Math.floor((s?.time ?? 0) / 1000)));
  return (
    <ol className="chapters" aria-label="Incident replay progress">
      {chapters.map(([start, name], i) => {
        const end = chapters[i + 1]?.[0] ?? 45;
        const current = sec >= start && sec < end;
        return (
          <li
            key={name}
            aria-current={current ? "step" : undefined}
            className={sec >= end ? "done" : ""}
          >
            <span>0{i + 1}</span> {name}
            <div>
              <i
                style={{
                  width:
                    Math.max(0, Math.min(1, (sec - start) / (end - start))) *
                      100 +
                    "%",
                }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Signal({ inspect }: { inspect: (id: string) => void }) {
  const g = useDoc((d) => d.g);
  const id = live(({ s }) => {
    if (!s) return "";
    let best = "",
      rank = 0,
      amount = 0;
    for (const n of g.nodes) {
      const m = s.nodes[n.id];
      if (!m) continue;
      const down = n.down || g.outages?.includes(n.region ?? "East");
      const priority = m.drops
        ? 4
        : down
          ? 3
          : m.depth
            ? 2
            : m.util > 0
              ? 1
              : 0;
      const value = m.drops || m.depth || m.util;
      if (priority > rank || (rank === priority && value > amount)) {
        best = n.id;
        rank = priority;
        amount = value;
      }
    }
    return best;
  });
  const n = g.nodes.find((item) => item.id === id);
  const m = live(({ s }) => s?.nodes[id]);
  if (!n || !m) return null;
  const down = n.down || g.outages?.includes(n.region ?? "East");
  const label = down
    ? "Offline"
    : m.drops
      ? "Dropping"
      : m.depth
        ? "Queue"
        : "Highest use";
  const value = down
    ? ""
    : m.drops
      ? fmt(m.drops) + "/s"
      : m.depth
        ? fmt(m.depth)
        : fmt(m.util) + "%";
  const alert =
    down || m.drops
      ? "var(--red)"
      : m.depth || m.util >= 90
        ? "var(--amber)"
        : undefined;
  return (
    <button
      className="signal"
      title={"Inspect " + n.name}
      onClick={() => inspect(id)}
    >
      <span style={{ color: alert }}>
        {alert ? <TriangleAlert /> : <Gauge />}
        {label}
      </span>
      <b>{n.name}</b>
      {value && <strong style={{ color: alert }}>{value}</strong>}
      <ArrowUpRight />
    </button>
  );
}
