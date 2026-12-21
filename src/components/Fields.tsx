import { ModuleMark } from "./ModuleMark";
import { useLayoutEffect, useRef, useState } from "react";
import {
  X,
  Globe2,
  Coins,
  Activity,
  Waypoints,
  TimerReset,
  Settings2,
} from "lucide-react";
import { edit, useDoc, live, reset } from "../stores";
import {
  defaults,
  delays,
  prices,
  regions,
  type Graph,
  type Item,
  type Region,
} from "../schemas";
import { actions, fmt } from "./Nodes";
import "./controls.css";

export function Field({
  label,
  value,
  change,
  max = 1e6,
  min = 0,
  decimal = false,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  max?: number;
  min?: number;
  decimal?: boolean;
}) {
  const [draft, set] = useState<string>();
  const cancel = useRef(false);
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={decimal ? "any" : 1}
        value={draft ?? value}
        onChange={(e) => set(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            cancel.current = true;
            e.currentTarget.blur();
          }
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          if (
            !cancel.current &&
            draft !== undefined &&
            draft !== "" &&
            Number.isFinite(+draft)
          ) {
            const next = Math.max(
              min,
              Math.min(max, decimal ? +draft : Math.round(+draft)),
            );
            if (next !== value) change(next);
          }
          cancel.current = false;
          set(undefined);
        }}
      />
    </label>
  );
}

function Value({ name, value }: { name: string; value: string | number }) {
  return (
    <div className="control-value">
      <span>{name}</span>
      <output>{value}</output>
    </div>
  );
}

function NodeProperties({ n, g }: { n: Item; g: Graph }) {
  const metrics = live((s) => s.s?.nodes);
  const m = metrics?.[n.id],
    config = { ...defaults, ...n };
  const update = (patch: Partial<Item>) =>
    edit((g) =>
      Object.assign(
        g.nodes.find((a) => a.id === n.id)!,
        patch,
      ),
    );
  const numeric = (
    k:
      | Exclude<keyof typeof defaults, "region">
      | "capacity"
      | "delay"
      | "ratio"
      | "buffer",
    label: string,
    max = 60000,
    min = 0,
  ) => (
    <Field
      label={label}
      max={max}
      min={min}
      value={config[k]}
      change={(v) => update({ [k]: v })}
    />
  );
  const downstream = g.edges
    .filter((e) => e.source === n.id)
    .map(({ target }) => g.nodes.find((node) => node.id === target)!);
  return (
    <>
      <input
        key={n.name}
        aria-label="Node name"
        maxLength={32}
        defaultValue={n.name}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") e.currentTarget.value = n.name;
        }}
        onBlur={(e) => {
          const name = e.currentTarget.value.trim() || n.name;
          e.currentTarget.value = name;
          if (name !== n.name) update({ name });
        }}
      />
      <label>
        Region
        <select
          value={config.region}
          onChange={(e) => update({ region: e.currentTarget.value as Region })}
        >
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      {g.outages?.includes(config.region) && (
        <p className="outage">
          {config.region} is offline. Restore it in Regions.
        </p>
      )}
      {numeric(
        "capacity",
        n.type === "Rate limiter" ? "Sustained (rps)" : "Capacity (rps)",
        1e6,
      )}
      {n.type !== "Rate limiter" && numeric("buffer", "Buffer (req)", 1e6)}
      {numeric("delay", "Delay (ms)", 10000)}
      {(n.type === "Redis cache" || n.type === "CDN") && (
        <>
          {numeric("ratio", "Hit ratio (%)", 100)}
          <Value
            name="Observed read hits"
            value={m?.reads ? fmt((100 * m.hits) / m.reads) + "%" : "—"}
          />
          <Value name="Origin offload" value={fmt(m?.hits ?? 0) + " rps"} />
        </>
      )}
      {n.type === "DNS" && (
        <>
          {numeric("ttl", "TTL (ms)")}
          <p>
            Refresh the nearest healthy route on expiry. Set the one-way delays
            in Regions.
          </p>
        </>
      )}
      {n.type === "Rate limiter" && (
        <>
          {numeric("burst", "Burst (tokens)", 1e6)}
          <Value name="Throttled" value={fmt(m?.throttled ?? 0) + " rps"} />
        </>
      )}
      {n.type === "Circuit breaker" && (
        <>
          {numeric("threshold", "Failures (%)", 100, 1)}
          {numeric("samples", "Minimum samples", 1e6, 1)}
          {numeric("cooldown", "Cooldown (ms)")}
          <Value name="Breaker" value={m?.breaker ?? "—"} />
          <p>
            Open blocks requests until cooldown. Half-open probes test recovery.
          </p>
        </>
      )}
      {n.type === "Database" && (
        <>
          <label>
            Role
            <select
              value={n.role ?? ""}
              onChange={(e) =>
                update({
                  role: (e.currentTarget.value || undefined) as Item["role"],
                })
              }
            >
              <option value="">Standalone</option>
              <option value="primary">Primary</option>
              <option value="replica">Replica</option>
            </select>
          </label>
          {n.role === "replica" && (
            <>
              {numeric("lag", "Replica lag (ms)")}
              <Value name="Stale reads" value={fmt(m?.stale ?? 0) + " rps"} />
            </>
          )}
          {n.role && (
            <p>
              Connect the same upstream to a primary for writes and replicas for
              reads. Promotion is manual.
            </p>
          )}
        </>
      )}
      {n.type === "Shard router" && (
        <>
          {numeric("skew", "Hot key (%)", 100)}
          <p>
            First route receives the hot key. Additional keys spread across
            shards.
          </p>
        </>
      )}
      {n.type === "Kafka" && (
        <>
          {numeric("partitions", "Partitions", 32, 1)}
          {numeric("retention", "Retention (ms)", 60000, 1)}
          <Value name="Expired" value={fmt(m?.expired ?? 0) + " rps"} />
          <p>
            Connect Workers for consumption. One consumer per partition at most.
          </p>
          <details>
            <summary>Partition lag</summary>
            {m?.lag?.map((value, i) => (
              <Value
                key={i}
                name={"Partition " + i}
                value={fmt(value) + " req"}
              />
            ))}
          </details>
        </>
      )}
      {(n.type === "Kafka" || n.type === "Message queue") && (
        <Value name="Admitted" value={fmt(m?.admitted ?? 0) + " rps"} />
      )}
      {n.type === "API server" && (
        <>
          <Value
            name="Ready / desired"
            value={m ? m.ready + " / " + m.desired : "—"}
          />
          <details>
            <summary>
              <Settings2 />
              Autoscaling
            </summary>
            <p>
              Raise the maximum to enable scaling. Capacity applies per ready
              replica.
            </p>
            {numeric("maxReplicas", "Maximum", 64, config.minReplicas)}
            {numeric("minReplicas", "Minimum", config.maxReplicas, 1)}
            {numeric("scaleIn", "Scale in (%)", config.scaleOut - 1)}
            {numeric("scaleOut", "Scale out (%)", 100, config.scaleIn + 1)}
            {numeric("sustain", "Sustain (ms)")}
            {numeric("startup", "Startup (ms)")}
            {numeric("cooldown", "Cooldown (ms)")}
          </details>
        </>
      )}
      {actions(n)}
      <div className="readings">
        <Value name="Incoming" value={fmt(m?.input ?? 0) + " rps"} />
        <Value name="Queued" value={fmt(m?.depth ?? 0) + " req"} />
        <Value name="Dropped" value={fmt(m?.drops ?? 0) + " rps"} />
      </div>
      {downstream.length > 0 && (
        <details open={n.type === "Shard router" || n.type === "DNS"}>
          <summary>
            <Waypoints />
            Outbound routes
          </summary>
          {downstream.map((target) => (
            <Route key={target.id} n={n} target={target} />
          ))}
        </details>
      )}
    </>
  );
}

function Route({ n, target }: { n: Item; target: Item }) {
  const rate = live((x) => x.s?.flows[n.id + ">" + target.id] ?? 0);
  return (
    <Value
      name={target.name + " · " + (target.region ?? defaults.region)}
      value={fmt(rate) + " rps"}
    />
  );
}

function RegionSettings({ g }: { g: Graph }) {
  return (
    <details>
      <summary>
        <Globe2 />
        Regions
      </summary>
      {regions.map((region) => {
        const down = g.outages?.includes(region);
        const group = g.nodes.filter(
          (n) => (n.region ?? defaults.region) === region,
        );
        return (
          <div className="area" key={region}>
            <div>
              <strong>{region}</strong>
              <small>{group.map((n) => n.name).join(", ") || "Empty"}</small>
            </div>
            <button
              className={down ? "outage" : ""}
              title={(down ? "Restore " : "Disable ") + region}
              onClick={() =>
                edit((x) => {
                  x.outages = down
                    ? x.outages?.filter((r) => r !== region)
                    : [...(x.outages ?? []), region];
                })
              }
            >
              {down ? "Restore" : "Disable"}
            </button>
          </div>
        );
      })}
      <p>One-way propagation, added once to global network delay.</p>
      {regions.map((from, i) =>
        regions.map((to, j) =>
          i === j ? null : (
            <Field
              key={from + to}
              label={from + " → " + to + " (ms)"}
              max={10000}
              value={(g.latency ?? delays)[i][j]}
              change={(v) =>
                edit((x) => {
                  x.latency ??= structuredClone(delays);
                  x.latency[i][j] = v;
                })
              }
            />
          ),
        ),
      )}
    </details>
  );
}

function usd(n: number | null | undefined) {
  return n == null
    ? "—"
    : n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: n < 1 ? 6 : 2,
      });
}
function Costs({ g }: { g: Graph }) {
  const s = live((x) => x.s),
    cost = s?.cost;
  return (
    <details>
      <summary>
        <Coins />
        Illustrative cost
      </summary>
      <p>
        Sample USD coefficients for planning. No vendor pricing. Estimate
        assumes 1 kB per cross-region hop and a 730-hour month.
      </p>
      {(["hour", "requests", "transfer"] as const).map((k, i) => (
        <Field
          key={k}
          decimal
          label={["$/replica-hour", "$/M node services", "$/GB transfer"][i]}
          value={(g.pricing ?? prices)[k]}
          change={(v) =>
            edit((x) => {
              x.pricing ??= { ...prices };
              x.pricing[k] = v;
            })
          }
        />
      ))}
      <div className="readings">
        <Value
          name="Simulated time"
          value={((s?.time ?? 0) / 1000).toFixed(1) + " s"}
        />
        <Value name="Replica hours" value={usd(cost?.hour)} />
        <Value name="Node services" value={usd(cost?.requests)} />
        <Value name="Transfer" value={usd(cost?.transfer)} />
        <Value name="Run total" value={usd(cost?.total)} />
        <Value name="Per 1M successes" value={usd(cost?.perMillion)} />
        <Value name="Projected month" value={usd(cost?.monthly)} />
      </div>
    </details>
  );
}

function Decisions() {
  const events = live((s) => s.s?.events);
  return (
    <details>
      <summary>
        <Activity />
        Engine decisions
      </summary>
      {events?.length ? (
        events.map((event, i) => <p key={i}>{event}</p>)
      ) : (
        <p>No engine actions yet.</p>
      )}
    </details>
  );
}
function Traffic({ g }: { g: Graph }) {
  const s = live((x) => x.s);
  return (
    <>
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
      <Field
        label="Seed · resets run"
        value={g.seed ?? 42}
        max={4294967295}
        change={(v) => {
          edit((x) => (x.seed = v));
          reset();
        }}
      />
      <details>
        <summary>
          <TimerReset />
          Retry policy
        </summary>
        <p>
          Read requests only. Backoff grows with each retry and includes seeded
          jitter. The original timeout still applies.
        </p>
        {(["retries", "backoff", "budget"] as const).map((k, i) => (
          <Field
            key={k}
            label={["Retries per read", "Base delay (ms)", "Budget (%)"][i]}
            value={g[k] ?? [0, 100, 20][i]}
            max={[5, 10000, 100][i]}
            change={(v) => edit((x) => (x[k] = v))}
          />
        ))}
        <div className="readings">
          <Value name="Generated" value={fmt(s?.generated ?? 0)} />
          <Value name="Attempts" value={fmt(s?.attempts ?? 0)} />
          <Value name="Retries" value={fmt(s?.retries ?? 0)} />
          <Value name="Completed" value={fmt(s?.success ?? 0)} />
          <Value name="Failed" value={fmt(s?.failed ?? 0)} />
          <Value name="Pending" value={fmt(s?.pending ?? 0)} />
          <Value name="Replication" value={fmt(s?.replication ?? 0)} />
        </div>
      </details>
    </>
  );
}

export function Inspector({ id, close }: { id: string; close: () => void }) {
  const g = useDoc((x) => x.g),
    n = g.nodes.find((a) => a.id === id);
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const panel = ref.current!,
      board = panel.parentElement!;
    function position() {
      const b = board.getBoundingClientRect(),
        card = board
          .querySelector('.react-flow__node[data-id="' + CSS.escape(id) + '"]')
          ?.getBoundingClientRect();
      const vertical =
        b.width < 620 ||
        (!!card && Math.max(card.left - b.left, b.right - card.right) < 308);
      panel.classList.toggle("sheet", vertical);
      panel.classList.toggle(
        "opposite",
        !!card &&
          (vertical
            ? card.top - b.top > b.bottom - card.bottom
            : card.left - b.left > b.right - card.right),
      );
      if (vertical)
        panel.style.maxHeight =
          Math.min(
            b.height - 12,
            Math.max(
              124,
              card
                ? Math.max(card.top - b.top, b.bottom - card.bottom) - 15
                : b.height * 0.88,
            ),
          ) + "px";
      else panel.style.removeProperty("max-height");
    }
    position();
    // React Flow replaces the viewport when rotating between desktop and phone layouts.
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.target instanceof Element &&
            (r.target.classList.contains("react-flow__viewport") ||
              r.target === board ||
              (r.target.classList.contains("react-flow__node") &&
                r.target.getAttribute("data-id") === id)),
        )
      )
        position();
    });
    observer.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    const resize = new ResizeObserver(position);
    resize.observe(board);
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, [id, g.nodes]);
  return (
    <aside
      className="inspector controls-panel"
      aria-label="Inspector"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className="control-heading">
        <h3>
          {n && <ModuleMark type={n.type} size={25} />}
          {n?.type || "Simulation"}
        </h3>
        <button title="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {n ? (
        <>
          <NodeProperties g={g} n={n} />
          <details>
            <summary>
              <Settings2 />
              Traffic settings
            </summary>
            <Traffic g={g} />
          </details>
        </>
      ) : (
        <Traffic g={g} />
      )}
      <RegionSettings g={g} />
      <Costs g={g} />
      <Decisions />
    </aside>
  );
}
