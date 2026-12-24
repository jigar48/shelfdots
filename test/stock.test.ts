import { expect, test } from "vitest";
import { cost, csv, letter, money, reorder, rows, whole } from "../src/stock.ts";
import type { Group, Item } from "../src/types.ts";

const g = (id: number, o: Partial<Group> = {}): Group => ({ id, color: 0, name: "", deep: 1, low: null, full: null, price: null, ...o });
const put = (group: number, n: number): Item[] => Array.from({ length: n }, (_, id) => ({ id, box: [0, 0, 1, 1], group, sure: 1, check: id ? "" : "item", by: "ai" }));

test("counts, depth and totals", () => {
  const [a, b] = rows([g(1, { deep: 3 }), g(2)], [...put(1, 4), ...put(2, 2)]);
  expect([a!.seen, a!.total, a!.check, b!.seen, b!.total]).toEqual([4, 12, 1, 2, 2]);
  expect([a!.title, b!.title]).toEqual(["Group A", "Group B"]);
});
test("low means at or under the level, and only when a level is set", () => {
  const low = (n: number, level: number | null) => rows([g(1, { low: level })], put(1, n))[0]!.low;
  expect([low(3, 3), low(4, 3), low(2, 3), low(0, null), low(0, 0)]).toEqual([true, false, true, false, true]);
});
test("order fills up to the full number, with cost", () => {
  const all = rows([g(1, { low: 5, full: 12, price: 1.1, deep: 2 }), g(2, { low: 1, full: 9 }), g(3, { low: 2 })], [...put(1, 2), ...put(2, 5), ...put(3, 1)]);
  expect(all.map((r) => r.order)).toEqual([8, 0, 2]);
  expect(reorder(all).map((r) => r.group.id)).toEqual([1, 3]);
  expect(cost(reorder(all))).toBe(8.8);
});
test("a full number under the stock never gives a negative order", () => expect(rows([g(1, { low: 5, full: 2 })], put(1, 4))[0]!.order).toBe(0));
test("letters go past Z", () => expect([0, 25, 26, 27, 52].map(letter)).toEqual(["A", "Z", "AA", "AB", "BA"]));
test("typed numbers", () => {
  expect([whole("12"), whole(" 7 rows"), whole(""), whole("abc"), whole("-3"), whole("0", 1)]).toEqual([12, 7, null, null, 0, 1]);
  expect([money("$1,250.50"), money("2,5"), money("3"), money("x")]).toEqual([1250.5, 2.5, 3, null]);
});
test("the CSV is safe to open in a spreadsheet", () => {
  const text = csv(rows([g(1, { name: '=HYPERLINK("x")' }), g(2, { name: 'Mug, "blue"', low: 5, full: 6, price: 2 })], put(2, 4)));
  expect(text).toContain(`"'=HYPERLINK(""x"")"`);
  expect(text).toContain('"Mug, ""blue"""');
  expect(text.trim().split("\r\n")).toHaveLength(3);
  expect(text).toContain(",4,1,4,5,6,Low,2,2,4,1");
});
