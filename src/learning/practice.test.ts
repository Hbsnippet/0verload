import { expect, test } from "vitest";
import { cache, replica } from "../templates";
import { byId, grade, starter, tasks, compare } from "./practice";
for (const [i, t] of tasks.entries()) {
  test(t.name + " · frozen grading and recovery", () => {
    const g = starter(i);
    const first = grade(i, g);
    expect(first.score).toBeLessThan(100);
    expect(first.checks.reduce((sum, v) => sum + v.weight, 0)).toBe(100);
    g.rate = 0;
    g.seed = 321;
    g.reads = 0;
    expect(grade(i, g)).toEqual(first);
    if (i === 0) cache(g);
    if (i === 1) replica(g, "b");
    if (i === 2) byId(g, "w").capacity = 4000;
    if (i === 3) byId(g, "d").capacity = 20000;
    if (i === 4) byId(g, "b").capacity = 100000;
    expect(grade(i, g).score).toBe(100);
    g.edges.pop();
    expect(() => grade(i, g)).toThrow();
    g.nodes.pop();
    expect(() => grade(i, g)).toThrow();
  });
}
test("zero served earns no latency points", () => {
  const g = starter(2);
  byId(g, "w").capacity = 0;
  expect(grade(2, g).checks[1].pass).toBe(false);
});
test("offline recommendation isolates seed comparison", () => {
  const g = starter(0);
  const a = compare(g)!;
  expect(a.id).toBe("d");
  expect(a.after).toBeGreaterThan(a.before);
  expect(g).toEqual(starter(0));
});
