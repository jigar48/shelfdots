import type { Group, Item } from "./types.ts";

/** All sums of the app. No AI here: what you see is counted, multiplied and compared. */
export interface Row {
  group: Group;
  letter: string;
  title: string;
  seen: number;
  total: number;
  check: number;
  low: boolean;
  order: number;
  cost: number | null;
}

/** A, B, ... Z, AA, AB ... */
export function letter(n: number): string {
  let s = "";
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

export function rows(groups: Group[], items: Item[]): Row[] {
  return groups.map((group, n) => {
    const mine = items.filter((i) => i.group === group.id),
      seen = mine.length,
      total = seen * group.deep,
      low = group.low !== null && total <= group.low,
      // Without a "fill up to" number, one more than the low level is the least that makes it not low.
      order = low ? Math.max(0, (group.full ?? group.low! + 1) - total) : 0;
    return {
      group,
      letter: letter(n),
      title: group.name.trim() || `Group ${letter(n)}`,
      seen,
      total,
      check: mine.filter((i) => i.check).length,
      low,
      order,
      cost: group.price === null ? null : Math.round(order * group.price * 100) / 100,
    };
  });
}

export const reorder = (all: Row[]): Row[] => all.filter((r) => r.low && r.order > 0);
export const cost = (list: Row[]): number => Math.round(list.reduce((s, r) => s + (r.cost ?? 0), 0) * 100) / 100;

/** Reads what a person typed as a whole number of items, or null when it is empty or not a number. */
export function whole(text: string, least = 0): number | null {
  const n = Number.parseInt(text.replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) ? Math.min(99999, Math.max(least, n)) : null;
}
export function money(text: string): number | null {
  const n = Number.parseFloat(text.replace(/[^\d.,]/g, "").replace(/,(\d{1,2})$/, ".$1").replace(/,/g, ""));
  return Number.isFinite(n) ? Math.min(999999, Math.round(n * 100) / 100) : null;
}

/** One cell of a CSV. A leading = + - @ would run as a formula in a spreadsheet, so it gets an apostrophe. */
const cell = (v: string | number | null): string => {
  if (typeof v !== "string") return v === null ? "" : String(v);
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function csv(all: Row[]): string {
  const head = ["Group", "Name", "Visible items", "Rows deep", "Total", "Low at", "Fill up to", "Status", "Order", "Price each", "Order cost", "Marks to check"];
  const lines = all.map((r) => [r.letter, r.group.name.trim(), r.seen, r.group.deep, r.total, r.group.low, r.group.full, r.low ? "Low" : r.group.low === null ? "" : "OK", r.order, r.group.price, r.low ? r.cost : null, r.check]);
  return `\ufeff${[head, ...lines].map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`;
}
