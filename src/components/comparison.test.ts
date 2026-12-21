import { expect, test } from "vitest";
import { measure } from "./comparison";
const samples = Array.from({ length: 36 }, (_, i) => ({
  time: i * 100,
  generated: i * 100,
  success: i * 80,
  failed: i * 20,
}));
test("window boundaries interpolate cumulative counters, excluding prior work", () => {
  expect(measure(samples, 50)).toEqual({ rate: 800, error: 20 });
});
test("partial or sparse windows cannot be compared", () => {
  expect(measure(samples, 1000)).toBeUndefined();
  expect(
    measure(
      samples.filter((_, i) => i < 5 || i > 20),
      50,
    ),
  ).toBeUndefined();
});
