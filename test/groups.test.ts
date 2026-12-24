import { expect, test } from "vitest";
import { group, margin } from "../src/find/groups.ts";

const v = (...n: number[]) => Float32Array.from(n, (x) => x / Math.hypot(...n));
const looks = [v(1, 0, 0), v(0, 1, 0), v(1, 0.1, 0), v(0.95, 0, 0.1), v(0, 1, 0.1), v(0, 0, 1)];

test("items that look the same share a group, biggest group first", () => expect(group(looks, 0.8)).toEqual([0, 1, 0, 0, 1, 2]));
test("nothing to group", () => expect(group([], 0.8)).toEqual([]));
test("a stricter limit makes more groups", () => expect(new Set(group(looks, 0.9999)).size).toBe(6));
test("a clear item has a bigger margin than one in between", () => {
  const all = [v(1, 0, 0), v(1, 0.05, 0), v(0, 1, 0), v(0, 1, 0.05), v(1, 0.95, 0)],
    of = [0, 0, 1, 1, 0];
  expect(margin(0, all, of)).toBeGreaterThan(margin(4, all, of));
  expect(margin(4, all, of)).toBeLessThan(0.1);
});
