import type { Box } from "../types.ts";

export interface Hit {
  box: Box;
  sure: number;
}

export function overlap(a: Box, b: Box): number {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]),
    h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? w * h : 0;
}
/** Shared area divided by total area. */
export const iou = (a: Box, b: Box): number => {
  const o = overlap(a, b);
  return o && o / (a[2] * a[3] + b[2] * b[3] - o);
};

/** Keeps the surest box of every pile of boxes on one item. `inside` also drops a box that lies almost wholly in a surer one. */
export function best(hits: Hit[], limit: number, inside = 1.01): Hit[] {
  const out: Hit[] = [];
  for (const h of [...hits].sort((a, b) => b.sure - a.sure)) {
    const area = h.box[2] * h.box[3];
    if (out.every((k) => iou(k.box, h.box) < limit && overlap(k.box, h.box) < inside * Math.min(area, k.box[2] * k.box[3]))) out.push(h);
  }
  return out;
}

export const median = (v: number[]): number => {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b),
    m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Splits a photo into overlapping parts, so small items are looked at from closer by. */
export function parts(w: number, h: number, across: number, share = 0.2): Box[] {
  const long = Math.max(w, h),
    size = long / (across - (across - 1) * share),
    cols = Math.max(1, Math.ceil((w - size * share) / (size * (1 - share)) - 0.05)),
    rows = Math.max(1, Math.ceil((h - size * share) / (size * (1 - share)) - 0.05));
  const at = (n: number, k: number, all: number, s: number) => (n === 1 ? 0 : ((all - s) * k) / (n - 1));
  const pw = Math.min(size, w),
    ph = Math.min(size, h),
    out: Box[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([at(cols, c, w, pw), at(rows, r, h, ph), pw, ph]);
  return out;
}

/** True when a box touches an edge of its part that is not an edge of the photo: the item was probably cut there. */
export function cut(b: Box, part: Box, w: number, h: number): boolean {
  const e = Math.max(part[2], part[3]) * 0.006;
  return (
    (b[0] <= part[0] + e && part[0] > 1) ||
    (b[1] <= part[1] + e && part[1] > 1) ||
    (b[0] + b[2] >= part[0] + part[2] - e && part[0] + part[2] < w - 1) ||
    (b[1] + b[3] >= part[1] + part[3] - e && part[1] + part[3] < h - 1)
  );
}

/** Reading order: shelf by shelf from the top, left to right. */
export function inOrder<T extends { box: Box }>(items: T[]): T[] {
  const left = [...items].sort((a, b) => a.box[1] + a.box[3] / 2 - b.box[1] - b.box[3] / 2),
    out: T[] = [];
  while (left.length) {
    const first = left[0]!,
      line = first.box[1] + first.box[3] / 2 + first.box[3] * 0.5,
      row = left.filter((i) => i.box[1] + i.box[3] / 2 <= line);
    out.push(...row.sort((a, b) => a.box[0] + a.box[2] / 2 - b.box[0] - b.box[2] / 2));
    for (const i of row) left.splice(left.indexOf(i), 1);
  }
  return out;
}
