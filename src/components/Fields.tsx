import { useState } from "react";
import { X } from "lucide-react";
import { edit, useDoc, live } from "../stores";
import { actions, fmt } from "./Nodes";
export function Field({
  label,
  value,
  change,
  max = 1e6,
  min = 0,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  max?: number;
  min?: number;
}) {
  const [draft, set] = useState<string>();
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={draft ?? value}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          if (draft !== undefined && draft !== "")
            change(Math.max(min, Math.min(max, Math.round(+draft))));
          set(undefined);
        }}
      />
    </label>
  );
}
export function Inspector({ id, close }: { id: string; close: () => void }) {
  const g = useDoc((x) => x.g),
    n = g.nodes.find((a) => a.id === id),
    m = live((x) => x.s?.nodes[id]);
  return (
    <aside className="inspector">
      <button className="float-right" title="Close" onClick={close}>
        <X size={16} />
      </button>
      <h3>{n?.type || "Simulation"}</h3>
      {n && (
        <>
          <input
            aria-label="Node name"
            maxLength={32}
            defaultValue={n.name}
            onBlur={(e) => {
              if (e.target.value.trim())
                edit(
                  (x) =>
                    (x.nodes.find((a) => a.id === id)!.name = e.target.value),
                );
            }}
          />
          {(
            [
              "capacity",
              "buffer",
              "delay",
              ...(n.type === "Redis cache" ? ["ratio" as const] : []),
            ] as const
          ).map((k, i) => (
            <Field
              key={k}
              label={
                [
                  "Capacity (rps)",
                  "Buffer (req)",
                  "Delay (ms)",
                  "Hit ratio (%)",
                ][i]
              }
              value={n[k]}
              max={[1e6, 1e6, 10000, 100][i]}
              change={(v) =>
                edit((x) => (x.nodes.find((a) => a.id === id)![k] = v))
              }
            />
          ))}
          {actions(n)}
          <p>
            Incoming {fmt(m?.input || 0)} rps
            <br />
            Queued {fmt(m?.depth || 0)} req
            <br />
            Dropped {fmt(m?.drops || 0)} rps
            <br />
            {n.type === "Message queue" &&
              "Admitted " + fmt(m?.admitted || 0) + " rps"}
            {n.type === "Redis cache" &&
              "Hits " + (m?.reads ? fmt((100 * m.hits) / m.reads) + "%" : "—")}
          </p>
        </>
      )}
      <h3>Traffic settings</h3>
      {(["reads", "network", "timeout"] as const).map((k, i) => (
        <Field
          key={k}
          label={["Reads (%)", "Network (ms)", "Timeout (ms)"][i]}
          value={g[k]}
          max={[100, 10000, 60000][i]}
          min={i === 2 ? 1 : 0}
          change={(v) => edit((x) => (x[k] = v))}
        />
      ))}
    </aside>
  );
}
