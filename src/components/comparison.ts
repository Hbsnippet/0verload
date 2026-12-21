import type { Snapshot } from "../engine";
export type Counters = Pick<
  Snapshot,
  "time" | "success" | "failed" | "generated"
>;
export const windows = [
  {
    cause: "Database at capacity",
    fix: "Shared cache",
    before: 9500,
    after: 20000,
  },
  { cause: "Single API", fix: "New replica", before: 30000, after: 41000 },
];
const duration = 3000;

// Sample cumulative counters at fixed boundaries. Interpolate only within
// consecutive snapshots so a stalled tab can't invent a steady-state result.
function at(history: Counters[], t: number) {
  const i = history.findIndex((s) => s.time >= t);
  if (i < 0) return;
  const b = history[i];
  if (b.time === t) return b;
  if (!i) return;
  const a = history[i - 1],
    dt = b.time - a.time;
  if (dt > 500) return;
  const read = (key: "success" | "failed" | "generated") =>
    a[key] + ((b[key] - a[key]) * (t - a.time)) / dt;
  return {
    generated: read("generated"),
    success: read("success"),
    failed: read("failed"),
  };
}
export function measure(history: Counters[], start: number) {
  const end = start + duration,
    from = at(history, start),
    to = at(history, end);
  if (!from || !to || to.generated <= from.generated) return;
  for (let i = 1; i < history.length; i++)
    if (
      history[i].time > start &&
      history[i - 1].time < end &&
      history[i].time - history[i - 1].time > 500
    )
      return;
  const done = to.success - from.success,
    failures = to.failed - from.failed;
  if (done + failures <= 0) return;
  return {
    rate: Math.round((done * 1000) / duration),
    error: (100 * failures) / (done + failures),
  };
}
