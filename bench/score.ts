// Compares the app's marks with the answers. The rules are in RULES.md.
import { iou, overlap } from "../src/find/boxes.ts";
import type { Box } from "../src/types.ts";

export interface Mark {
  box: Box;
  group: number;
  check: string;
}
export interface Answer {
  /** left, top, width, height, group letter */
  items: [number, number, number, number, string][];
  out: Box[];
}
export interface Score {
  items: number;
  marks: number;
  found: number;
  missed: number;
  invented: number;
  inventedChecked: number;
  misgrouped: number;
  misgroupedChecked: number;
  checked: number;
  trueGroups: number;
  appGroups: number;
  countError: number;
  exact: boolean;
}
const MATCH = 0.4;
const box = (i: Answer["items"][number]): Box => [i[0], i[1], i[2], i[3]];
const leftOut = (b: Box, out: Box[]) => out.some((o) => overlap(b, o) > 0.5 * b[2] * b[3]);

/** Pairs marks with items one to one, best overlap first. */
export function pair(marks: Box[], items: Box[]): [mark: number, item: number][] {
  const all = marks.flatMap((m, a) => items.map((t, b) => [a, b, iou(m, t)] as const)).filter((p) => p[2] >= MATCH);
  const [usedA, usedB] = [new Set<number>(), new Set<number>()],
    out: [number, number][] = [];
  for (const [a, b] of all.sort((p, q) => q[2] - p[2]))
    if (!usedA.has(a) && !usedB.has(b)) {
      usedA.add(a);
      usedB.add(b);
      out.push([a, b]);
    }
  return out;
}

export function score(app: Mark[], answer: Answer): Score {
  const marks = app.filter((m) => !leftOut(m.box, answer.out)),
    items = answer.items.filter((i) => !leftOut(box(i), answer.out)),
    pairs = pair(
      marks.map((m) => m.box),
      items.map(box),
    ),
    hit = new Set(pairs.map((p) => p[0]));
  // Each app group belongs to the true group it shares most items with, each true group once.
  const share = new Map<string, number>();
  for (const [a, b] of pairs) {
    const k = `${marks[a]!.group}|${items[b]![4]}`;
    share.set(k, (share.get(k) ?? 0) + 1);
  }
  const own = new Map<string, string>(),
    taken = new Set<string>();
  for (const [k] of [...share].sort((x, y) => y[1] - x[1])) {
    const [g, t] = k.split("|") as [string, string];
    if (!own.has(g) && !taken.has(t)) {
      own.set(g, t);
      taken.add(t);
    }
  }
  const wrong = pairs.filter(([a, b]) => own.get(String(marks[a]!.group)) !== items[b]![4]),
    invented = marks.filter((_, i) => !hit.has(i));
  return {
    items: items.length,
    marks: marks.length,
    found: pairs.length,
    missed: items.length - pairs.length,
    invented: invented.length,
    inventedChecked: invented.filter((m) => m.check).length,
    misgrouped: wrong.length,
    misgroupedChecked: wrong.filter(([a]) => marks[a]!.check).length,
    checked: marks.filter((m) => m.check).length,
    trueGroups: new Set(items.map((i) => i[4])).size,
    appGroups: new Set(marks.map((m) => m.group)).size,
    countError: Math.abs(marks.length - items.length),
    exact: marks.length === items.length,
  };
}
