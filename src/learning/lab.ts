import { create } from "zustand";
import { doc, live, edit, replace, set, useDoc } from "../stores";
import type { Graph } from "../schemas";
import { byId, grade, inject, starter, tasks, warmup } from "./practice";

type Session = {
  index: number;
  run: number;
  interview: boolean;
  deadline: number;
  hints: number;
  initial: Graph;
  paused: boolean;
  timeline: string[];
  trigger?: number;
  impact: number;
  recovery?: number;
  culprit?: string;
  result?: ReturnType<typeof grade>;
  graded?: Graph;
};
export const useLab = create(() => ({ session: null as Session | null }));
const lab = useLab.getState;
export function update(changes: Partial<Session>) {
  const s = lab().session;
  if (s) useLab.setState({ session: { ...s, ...changes } });
}
export function begin(i: number, interview: boolean, minutes: number) {
  const g = starter(i);
  warmup(g, i);
  const paused = lab().session?.paused ?? doc().paused;
  const initial = lab().session?.initial || doc().g;
  useLab.setState({ session: null });
  replace(g);
  set({ paused: false });
  useLab.setState({
    session: {
      initial,
      paused,
      index: i,
      interview,
      deadline: interview && minutes ? Date.now() + minutes * 60000 : 0,
      hints: 0,
      run: doc().id,
      timeline: [],
      impact: 0,
    },
  });
}
export function end(restore: boolean) {
  const s = lab().session;
  useLab.setState({ session: null });
  if (s && restore) {
    replace(s.initial);
    set({ paused: s.paused });
  }
}
function note(message: string) {
  const s = lab().session;
  if (s) update({ timeline: [...s.timeline.slice(-29), message] });
}
const at = (t: number) => (t / 1000).toFixed(1) + "s · ";
export function subscribe() {
  let injecting = false;
  const unwatch = watchEdits();
  function watchEdits() {
    return useDoc.subscribe((current, prev) => {
      const s = lab().session;
      if (s && current.workspace !== prev.workspace) {
        end(false);
        return;
      }
      if (
        !s ||
        current.demo ||
        current.g === prev.g ||
        injecting ||
        s.run !== current.id
      )
        return;
      const g = current.g,
        old = prev.g;
      const n = g.nodes.find(
        (n) =>
          !byId(old, n.id) ||
          Object.entries(n).some(
            ([key, v]) =>
              key !== "x" &&
              key !== "y" &&
              v !== byId(old, n.id)[key as keyof typeof n],
          ),
      );
      const removed = old.nodes.find((n) => !byId(g, n.id));
      const message = n
        ? (!byId(old, n.id) ? "Added " : "Edited ") + n.name
        : removed
          ? "Removed " + removed.name
          : g.rate !== old.rate
            ? "Demand " + g.rate + " rps"
            : JSON.stringify(g.edges) !== JSON.stringify(old.edges)
              ? "Changed routes"
              : "Edited workspace";
      note(at(live.getState().s?.time || 0) + message);
    });
  }
  const off = live.subscribe(({ s: m }) => {
    const s = lab().session;
    if (!m || !s || doc().demo) return;
    if (s.run !== doc().id) {
      update({
        run: doc().id,
        trigger: undefined,
        recovery: undefined,
        impact: 0,
        culprit: undefined,
        timeline: [],
      });
      return;
    }
    if (!s.trigger && m.time >= 3000) {
      if (!byId(doc().g, "a")) {
        note("Missing API 01 · retry challenge");
        update({ trigger: m.time });
        return;
      }
      injecting = true;
      try {
        edit((g) => inject(g, s.index));
      } finally {
        injecting = false;
      }
      update({ trigger: m.time });
      note(at(m.time) + tasks[s.index].fault);
      return;
    }
    if (!s.trigger || s.recovery) return;
    const culprit = doc().g.nodes.find(
      (n) => m.nodes[n.id]?.drops || m.nodes[n.id]?.depth,
    );
    if (culprit && !s.culprit)
      update({
        culprit:
          culprit.name +
          " · " +
          Math.round(m.nodes[culprit.id].drops) +
          " drops/s · " +
          m.nodes[culprit.id].depth +
          " queued",
      });
    if (s.impact !== m.failed) update({ impact: m.failed });
    if (
      m.time - s.trigger >= 1500 &&
      !m.error &&
      !m.depth &&
      m.ok >= tasks[s.index].load * 0.99
    ) {
      update({ recovery: m.time - s.trigger });
      note(at(m.time) + "Throughput restored");
    }
  });
  return () => {
    off();
    unwatch();
  };
}
