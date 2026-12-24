import { expect, test } from "vitest";
import { pair, score, type Answer, type Mark } from "../bench/score.ts";

const m = (x: number, group = 0, check = ""): Mark => ({ box: [x, 0, 10, 20], group, check });
const answer: Answer = { items: [[0, 0, 10, 20, "a"], [20, 0, 10, 20, "a"], [40, 0, 10, 20, "b"]], out: [] };

test("a perfect answer", () => expect(score([m(0), m(20), m(40, 1)], answer)).toMatchObject({ found: 3, missed: 0, invented: 0, misgrouped: 0, countError: 0, exact: true }));
test("a missed and an invented item do not cancel out", () => expect(score([m(0), m(20), m(80, 1, "item")], answer)).toMatchObject({ found: 2, missed: 1, invented: 1, inventedChecked: 1, exact: true }));
test("a second mark on one item is invented", () => expect(score([m(0), m(1), m(20), m(40, 1)], answer)).toMatchObject({ found: 3, invented: 1, countError: 1 }));
test("putting everything in one group is a grouping mistake", () => expect(score([m(0), m(20), m(40)], answer)).toMatchObject({ misgrouped: 1 }));
test("splitting one product over two groups is a grouping mistake", () => expect(score([m(0), m(20, 2, "group"), m(40, 1)], answer)).toMatchObject({ misgrouped: 1, misgroupedChecked: 1 }));
test("left-out areas count for nobody", () => expect(score([m(0), m(20)], { ...answer, out: [[38, 0, 30, 30]] })).toMatchObject({ items: 2, found: 2, missed: 0, invented: 0 }));
test("a box must overlap enough", () => expect(pair([[0, 0, 10, 20]], [[7, 0, 10, 20]])).toEqual([]));
