import { expect, test } from "vitest";
import { documentSchema } from "../schemas";
import { Engine } from "../engine";
import { node, preset } from "../templates";
import { scenarios, buildScenario } from "./scenarios";
import { shareURL, readFragment, anonymous } from "./share";
import { diagram } from "./render";

test("fragment round trip drops arbitrary names, ids, location and unknown state", () => {
  const g = buildScenario(scenarios[5], 1);
  g.seed = 123;
  g.name = "personal";
  g.nodes[1].name = "personal";
  Object.assign(g, { secret: "personal" });
  const link = shareURL("https://sample.invalid/?secret=personal#private", g)!;
  expect(link.startsWith("https://sample.invalid/#ol=2.")).toBe(true);
  const result = readFragment(new URL(link).hash);
  expect(result).toEqual(anonymous(g));
  expect(JSON.stringify(result)).not.toContain("personal");
  expect(result.seed).toBe(123);
  expect(result.outages).toEqual(["East"]);
});
test("hostile URLs rejected, no mutation", () => {
  const g = preset();
  g.seed = 42;
  const before = structuredClone(g);
  for (const hash of [
    "#ol=3.AA",
    "#ol=2.AAA",
    "#ol=2." + "A".repeat(8100),
    "#ol=2.not%valid",
    "#ol=2." +
      btoa(
        JSON.stringify({ ...g, edges: [...g.edges, g.edges[0]] }),
      ).replaceAll("=", ""),
  ])
    expect(() => readFragment(hash)).toThrow();
  expect(g).toEqual(before);
  g.nodes = Array.from({ length: 64 }, (_, i) => node("Worker", "w" + i, 0, 0));
  g.edges = [];
  expect(shareURL("https://sample.invalid/", g)).toBeNull();
});
test("full export escapes labels and bounds empty space", () => {
  const g = preset();
  g.nodes[0].name = '☂ " & <script>bad()</script>';
  g.nodes[0].x = -90000;
  g.nodes[4].x = 99000;
  const { width, svg } = diagram(g, true);
  expect(width).toBeLessThan(2400);
  expect(svg).not.toMatch(/<script|href=|<style|foreignObject/);
  expect(svg).toContain("☂ &quot; &amp; &lt;script&gt;");
  expect(svg.match(/rps capacity/g)).toHaveLength(5);
  expect(svg.match(/stroke-width="2"/g)).toHaveLength(5);
});
test("every scenario and its variants validate, real recovery is observable", () => {
  for (const s of scenarios) {
    for (const stage of [0, 1, 2]) {
      const g = buildScenario(s, stage);
      expect(documentSchema.parse(g)).toEqual(g);
      if (!g.nodes.length) continue;
      const e = new Engine();
      for (let i = 0; i < 210; i++) e.tick(g);
      const m = e.snapshot(g);
      if (stage === 2)
        expect(m.ok, s.title).toBeGreaterThanOrEqual(g.rate * 0.99);
      if (stage === 1) {
        if (s.title === "Multi-region checkout")
          expect(m.nodes.b.rate).toBeGreaterThan(0);
        else expect(m.ok, s.title).toBeLessThan(g.rate * 0.8);
      }
    }
  }
});
