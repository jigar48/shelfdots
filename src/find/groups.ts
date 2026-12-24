/** Puts items that look the same together. Plain code: the AI only turns each item into a list of numbers. */
import type { Box } from "../types.ts";

export function alike(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

/** How well two items fit together: mostly their looks, a little their size, and a little help when they stand side by side. */
export function fit(a: { look: Float32Array; box: Box }, b: { look: Float32Array; box: Box }): number {
  const [ax, ay, aw, ah] = a.box,
    [bx, by, bw, bh] = b.box,
    size = Math.exp(-(Math.log(aw / bw) ** 2 + Math.log(ah / bh) ** 2) / 0.08),
    dx = Math.abs(ax + aw / 2 - bx - bw / 2) / ((aw + bw) / 2),
    dy = Math.abs(ay + ah / 2 - by - bh / 2) / ((ah + bh) / 2),
    beside = (dx < 1.35 && dy < 0.35) || (dy < 1.35 && dx < 0.35);
  return 0.9 * alike(a.look, b.look) + 0.1 * size + (beside ? 0.05 : 0);
}
export const fits = (items: { look: Float32Array; box: Box }[]): number[][] => items.map((a) => items.map((b) => fit(a, b)));

/**
 * Starts with every item alone and keeps joining the two most alike groups, judged by the average over all their pairs,
 * until no two groups are alike enough. Returns a group number for each item, biggest group first.
 */
export function group(table: number[][], limit: number): number[] {
  const n = table.length,
    sim = table.map((r) => [...r]),
    size = new Array<number>(n).fill(1),
    of = table.map((_, i) => i),
    live = new Set(of);
  for (;;) {
    let top = limit,
      a = -1,
      b = -1;
    for (const i of live) for (const j of live) if (j > i && sim[i]![j]! >= top) [top, a, b] = [sim[i]![j]!, i, j];
    if (a < 0) break;
    const [na, nb] = [size[a]!, size[b]!];
    for (const k of live) if (k !== a && k !== b) sim[a]![k] = sim[k]![a] = (sim[a]![k]! * na + sim[b]![k]! * nb) / (na + nb);
    size[a] = na + nb;
    live.delete(b);
    for (let i = 0; i < n; i++) if (of[i] === b) of[i] = a;
  }
  const order = [...live].sort((a, b) => size[b]! - size[a]! || a - b);
  return of.map((g) => order.indexOf(g));
}

/** How clear the choice of group is for item `i`: its own group against the best other one, or how far it is from joining any. Near 0 means unsure. */
export function margin(i: number, table: number[][], of: number[], limit: number): number {
  const sum = new Map<number, [total: number, n: number]>();
  table[i]!.forEach((v, j) => {
    if (j === i) return;
    const s = sum.get(of[j]!) ?? [0, 0];
    sum.set(of[j]!, [s[0] + v, s[1] + 1]);
  });
  const own = sum.get(of[i]!);
  let other = -1;
  for (const [g, [t, n]] of sum) if (g !== of[i]) other = Math.max(other, t / n);
  return (own ? own[0] / own[1] : limit) - other;
}
