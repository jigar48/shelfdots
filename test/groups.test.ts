import { expect, test } from "vitest";
import { alike, fit, group, margin } from "../src/find/groups.ts";
import type { Box } from "../src/types.ts";

const v = (...n: number[]) => Float32Array.from(n, (x) => x / Math.hypot(...n));
const looks = [v(1, 0, 0), v(0, 1, 0), v(1, 0.1, 0), v(0.95, 0, 0.1), v(0, 1, 0.1), v(0, 0, 1)];

const table = (l: Float32Array[]) => l.map((a) => l.map((b) => alike(a, b)));

test("items that look the same share a group, biggest group first", () => expect(group(table(looks), 0.8)).toEqual([0, 1, 0, 0, 1, 2]));
test("nothing to group", () => expect(group([], 0.8)).toEqual([]));
test("a stricter limit makes more groups", () => expect(new Set(group(table(looks), 0.9999)).size).toBe(6));
test("a clear item has a bigger margin than one in between", () => {
  const all = [v(1, 0, 0), v(1, 0.05, 0), v(0, 1, 0), v(0, 1, 0.05), v(1, 0.95, 0)],
    of = [0, 0, 1, 1, 0];
  expect(margin(0, table(all), of, 0.8)).toBeGreaterThan(margin(4, table(all), of, 0.8));
  expect(margin(4, table(all), of, 0.8)).toBeLessThan(0.1);
});
test("an item alone is unsure only when it nearly joined another", () => {
  expect(margin(0, table([v(1, 0), v(0, 1)]), [0, 1], 0.8)).toBeGreaterThan(0.7);
  expect(margin(0, table([v(1, 0), v(1, 0.8)]), [0, 1], 0.8)).toBeLessThan(0.05);
});
test("same size and side by side help a little, looks decide", () => {
  const at = (look: Float32Array, box: Box) => ({ look, box }),
    a = at(v(1, 0), [0, 0, 50, 100]);
  expect(fit(a, at(v(1, 0), [52, 0, 50, 100]))).toBeGreaterThan(fit(a, at(v(1, 0), [400, 0, 50, 100])));
  expect(fit(a, at(v(1, 0), [400, 0, 50, 100]))).toBeGreaterThan(fit(a, at(v(1, 0), [400, 0, 90, 60])));
  expect(fit(a, at(v(0, 1), [52, 0, 50, 100]))).toBeLessThan(0.2);
});
