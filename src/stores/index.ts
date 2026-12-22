import { create } from "zustand";
import { documentSchema, type Graph } from "../schemas";
import { load, save } from "../persistence";
import type { Snapshot } from "../engine";
import { cache, preset, replica } from "../templates";
export const useDoc = create(() => ({
  g: load(),
  workspace: 0,
  saved: false,
  past: [] as Graph[],
  future: [] as Graph[],
  id: 0,
  paused: false,
  spike: 0,
  demo: null as Graph | null,
  notice: "",
  fit: 0,
}));
export const doc = useDoc.getState,
  set = useDoc.setState;
export const live = create(() => ({
  s: undefined as Snapshot | undefined,
  history: [] as Snapshot[],
  events: [] as string[],
}));
let timer: number;
export function notify(notice: string) {
  set({ notice });
  clearTimeout(timer);
  timer = window.setTimeout(() => set({ notice: "" }), 3200);
}
export function edit(fn: (g: Graph) => void, fit = false) {
  const { g, past, demo } = doc(),
    next = structuredClone(g);
  fn(next);
  if (!documentSchema.safeParse(next).success) {
    notify("Invalid settings or canvas limit reached");
    return;
  }
  const saved = demo ? doc().saved : save(next);
  if (!saved && !demo) notify("Local storage unavailable");
  set({
    g: next,
    spike: next.rate === g.rate && next.seed === g.seed ? doc().spike : 0,
    saved,
    past: demo ? past : [...past.slice(-59), g],
    future: demo ? doc().future : [],
    fit: doc().fit + Number(fit),
  });
}
export function undo(redo = false) {
  const { past, g, future, demo } = doc(),
    next = (redo ? future : past).at(-1);
  if (!next || demo) return;
  set({ saved: save(next) });
  set({
    g: next,
    spike: next.rate === g.rate && next.seed === g.seed ? doc().spike : 0,
    past: redo ? [...past, g] : past.slice(0, -1),
    future: redo ? future.slice(0, -1) : [...future, g],
  });
}
export function reset() {
  set({ id: doc().id + 1, spike: 0 });
  live.setState({ s: undefined, events: [], history: [] });
}
export function replace(g: Graph) {
  const result = documentSchema.safeParse(g);
  if (!result.success) return notify("Invalid architecture");
  set({ workspace: doc().workspace + 1 });
  // Replacing a document must not carry optional policies into the new run.
  edit((next) => {
    for (const key of Object.keys(next)) Reflect.deleteProperty(next, key);
    Object.assign(next, result.data);
  }, true);
  reset();
}
let stage = 0,
  wasPaused = false;
export function demo(exit = false) {
  const d = doc();
  if (!d.demo) wasPaused = d.paused;
  stage = 0;
  set({
    demo: exit ? null : d.demo || d.g,
    g: exit ? d.demo! : preset(),
    paused: exit ? wasPaused : false,
    fit: d.fit + 1,
  });
  reset();
}
export function receive(s: Snapshot) {
  const { events, history, s: prev } = live.getState();
  if (prev?.time === s.time) return;
  const bad = doc().g.nodes.find(
    (n) => s.nodes[n.id]?.drops || n.down || s.nodes[n.id]?.depth,
  );
  const culprit = doc().g.nodes.find((n) => s.nodes[n.id]?.drops);
  const msg = culprit
    ? culprit.name + " dropping requests · check buffer, routes and timeout"
    : prev?.error && !s.error
      ? "Recovered · requests completing without drops"
      : s.health === "Healthy"
        ? "Traffic flowing within capacity"
        : s.health === "Idle"
          ? "No traffic"
          : (bad?.name || "Route") +
            (bad?.down
              ? " offline"
              : s.error
                ? " dropping requests"
                : " near capacity or queuing");
  live.setState({
    s,
    history: [...history.slice(-119), s],
    events:
      prev?.health === s.health
        ? events
        : [(s.time / 1000).toFixed(1) + "s · " + msg, ...events.slice(0, 49)],
  });
  if (!doc().demo) return;
  if (s.time >= 45000) {
    set({ paused: true });
    return;
  }
  const target =
    s.time >= 34000
      ? 4
      : s.time >= 24000
        ? 3
        : s.time >= 13000
          ? 2
          : s.time >= 3000
            ? 1
            : 0;
  if (target === 1 && doc().g.rate < 100000)
    edit(
      (g) =>
        (g.rate = Math.min(100000, 1000 + Math.round((s.time - 3000) * 20))),
    );
  if (target > stage) {
    stage = target;
    live.setState(({ events }) => ({
      events: [
        (s.time / 1000).toFixed(1) +
          "s · " +
          [
            "",
            "Traffic ramp",
            "Inserted shared cache",
            "API 01 killed",
            "Replica added",
          ][stage],
        ...events.slice(0, 49),
      ],
    }));
    if (stage === 2) edit(cache, true);
    if (stage === 3) edit((g) => (g.nodes[2].down = true));
    if (stage === 4) edit((g) => replica(g, "b"), true);
  }
}
