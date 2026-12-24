/** Puts items that look the same together. Plain code: the AI only turns each item into a list of numbers. */

export function alike(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

/**
 * Starts with every item alone and keeps joining the two most alike groups, judged by the average over all their pairs,
 * until no two groups are alike enough. Returns a group number for each item, biggest group first.
 */
export function group(looks: Float32Array[], limit: number): number[] {
  const n = looks.length,
    sim = looks.map((a) => Float64Array.from(looks, (b) => alike(a, b))),
    size = new Array<number>(n).fill(1),
    of = looks.map((_, i) => i),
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

/** How well item `i` fits its own group, minus how well it fits the best other one. Low or negative means unsure. */
export function margin(i: number, looks: Float32Array[], of: number[]): number {
  const sum = new Map<number, [total: number, n: number]>();
  looks.forEach((l, j) => {
    if (j === i) return;
    const s = sum.get(of[j]!) ?? [0, 0];
    sum.set(of[j]!, [s[0] + alike(looks[i]!, l), s[1] + 1]);
  });
  const own = sum.get(of[i]!);
  let other = -1;
  for (const [g, [t, n]] of sum) if (g !== of[i]) other = Math.max(other, t / n);
  return own ? own[0] / own[1] - other : -other;
}
