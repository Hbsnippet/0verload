import {
  Pause,
  Play,
  RotateCcw,
  Zap,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { cache } from "../templates";
import { demo, doc, edit, live, reset, set, useDoc } from "../stores";
import { Field } from "./Fields";
function Caption({ sec }: { sec: number }) {
  const dbDrops = live((d) => !!d.s?.nodes.d?.drops);
  const waiting = live((d) => !!d.s?.depth);
  const errors = live((d) => !!d.s?.error);
  const text =
    sec >= 45
      ? "demo complete · " +
        (waiting || errors
          ? "Check remaining pressure"
          : "Throughput recovered")
      : sec >= 34
        ? waiting || errors
          ? "New replica online · draining the API queue"
          : "Two healthy APIs split the load again"
        : sec >= 24
          ? "API 01 offline · one server takes all traffic"
          : sec >= 13
            ? waiting || errors
              ? "Cache absorbs reads · the database queue is draining"
              : "Cache hits bypass the database"
            : dbDrops
              ? "Database buffer full · excess reads dropped"
              : sec >= 3
                ? "Read demand rises toward 100k rps"
                : "Baseline · traffic split across two APIs";
  return <strong aria-live="polite">{text}</strong>;
}
export function Transport({ settings }: { settings: () => void }) {
  const { g, paused, demo: running } = useDoc(),
    sec = live((x) => Math.floor((x.s?.time || 0) / 1000));
  const rate = (v: number) => edit((x) => (x.rate = v));
  return (
    <div className="transport">
      <button
        className="primary"
        title={paused ? "Play" : "Pause"}
        disabled={!!running && sec >= 45}
        onClick={() => set({ paused: !paused })}
      >
        {paused ? <Play /> : <Pause />}
      </button>
      {!running && (
        <button title="Reset" onClick={reset}>
          <RotateCcw />
        </button>
      )}
      <span className="mono sim" title="Simulated time">
        <small>SIM TIME</small>
        {String(Math.floor(sec / 60)).padStart(2, "0")}:
        {String(sec % 60).padStart(2, "0")}
      </span>
      {running ? (
        <>
          <Caption sec={sec} />
          <button onClick={() => demo()}>
            <RotateCcw />
            Restart
          </button>
          <button className="focus-exit" onClick={() => demo(true)}>
            Exit demo
          </button>
        </>
      ) : (
        <>
          <select
            aria-label="Speed"
            value={g.speed}
            onChange={(e) =>
              edit((x) => (x.speed = Number(e.target.value) as typeof g.speed))
            }
          >
            {[0.5, 1, 2, 4].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
          <Field
            label="Traffic (rps)"
            value={g.rate}
            max={100000}
            change={rate}
          />
          <input
            aria-label="Traffic slider"
            style={{
              backgroundSize: `${g.rate / 1000}% 3px,100% 3px, 100% 6px`,
            }}
            type="range"
            min="0"
            max="100000"
            value={g.rate}
            onChange={(e) => rate(+e.target.value)}
          />
          <button
            title="100k for 5 seconds"
            onClick={() => {
              const before = g.rate,
                id = doc().id;
              rate(100000);
              setTimeout(() => {
                if (doc().id === id && doc().g.rate === 100000) rate(before);
              }, 5000);
            }}
          >
            <Zap />
            Spike
          </button>
          <button title="Traffic settings" onClick={settings}>
            <SlidersHorizontal />
          </button>
          <button
            className="cache"
            disabled={
              g.nodes.some((n) => n.type === "Redis cache") ||
              !g.nodes.some((n) => n.type === "Database")
            }
            onClick={() => edit(cache, true)}
          >
            <Layers />
            Insert cache
          </button>
        </>
      )}
    </div>
  );
}
