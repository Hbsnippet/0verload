import { expect, test } from "vitest";
import { runLesson, lessonGraph } from "./lesson";
import { documentSchema } from "../schemas";
test("the first lesson measures overload and recovery using the real engine", () => {
  const [before, peak, recovered] = runLesson();
  expect(before).toMatchObject({ rate: 1000, ok: 1000, error: 0 });
  expect(peak).toMatchObject({
    rate: 20000,
    ok: 12000,
    error: 40,
    queued: 24000,
  });
  expect(recovered).toMatchObject({
    rate: 20000,
    ok: 20000,
    error: 0,
    queued: 0,
  });
  expect(recovered.db).toBeGreaterThan(950);
  expect(recovered.db).toBeLessThan(1050);
});
test("opening the lesson uses a valid complete route and fresh documents", () => {
  const g = documentSchema.parse(lessonGraph(20000, true));
  expect(g.edges).toHaveLength(3);
  expect(g.nodes).toHaveLength(4);
  expect(lessonGraph().nodes).toHaveLength(3);
});
