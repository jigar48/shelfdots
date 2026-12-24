import { expect, test } from "vitest";
import { best, cut, inOrder, iou, median, parts } from "../src/find/boxes.ts";
import type { Box } from "../src/types.ts";

test("overlap is shared area over total area", () => {
  expect(iou([0, 0, 10, 10], [5, 0, 10, 10])).toBeCloseTo(1 / 3);
  expect(iou([0, 0, 10, 10], [10, 0, 10, 10])).toBe(0);
});
test("two boxes on one item become one, neighbors stay", () => {
  const hits = [
    { box: [0, 0, 10, 20] as Box, sure: 0.6 },
    { box: [1, 0, 10, 20] as Box, sure: 0.9 },
    { box: [11, 0, 10, 20] as Box, sure: 0.5 },
  ];
  expect(best(hits, 0.6).map((h) => h.sure)).toEqual([0.9, 0.5]);
});
test("a box inside a surer one is dropped", () => {
  expect(best([{ box: [0, 0, 10, 20], sure: 0.9 }, { box: [2, 2, 5, 5], sure: 0.8 }], 0.6, 0.85)).toHaveLength(1);
});
test("parts cover the whole photo and overlap", () => {
  for (const [w, h, n] of [[1200, 1600, 2], [1600, 1200, 3], [500, 2000, 2], [900, 900, 3]] as const) {
    const p = parts(w, h, n);
    for (let x = 0; x < w; x += 25) for (let y = 0; y < h; y += 25) expect(p.some(([a, b, c, d]) => x >= a && x <= a + c && y >= b && y <= b + d)).toBe(true);
    expect(Math.max(...p.map(([a, , c]) => a + c))).toBeCloseTo(w);
    expect(Math.max(...p.map(([, b, , d]) => b + d))).toBeCloseTo(h);
  }
});
test("an item cut by an inner edge is noticed, one at the photo's edge is not", () => {
  expect(cut([400, 50, 100, 50], [0, 0, 500, 500], 1000, 500)).toBe(true);
  expect(cut([0, 50, 100, 50], [0, 0, 500, 500], 1000, 500)).toBe(false);
});
test("reading order goes shelf by shelf", () => {
  const at = (x: number, y: number) => ({ box: [x, y, 10, 20] as Box });
  const [a, b, c, d] = [at(50, 0), at(0, 3), at(20, 60), at(5, 62)];
  expect(inOrder([c!, a!, d!, b!])).toEqual([b, a, d, c]);
});
test("median", () => expect([median([3, 1, 2]), median([1, 2]), median([])]).toEqual([2, 1.5, 0]));
