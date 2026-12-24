// Turns the raw results into a readable report.   node bench/report.mjs sealed
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const NAMES = { tidy: "Tidy shelves", crowded: "Crowded shelves", similar: "Similar products", hidden: "Partly hidden items", badlight: "Bad light", blur: "Blur", angle: "Odd angles", small: "Small items", empty: "Empty shelves", noshelf: "No shelf in the photo" };
export const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "-");
const sum = (l, k) => l.reduce((n, r) => n + Number(r[k]), 0),
  mid = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

export function total(r) {
  const t = { photos: r.length };
  for (const k of ["items", "marks", "found", "missed", "invented", "inventedChecked", "misgrouped", "misgroupedChecked", "checked", "exact", "trueGroups", "appGroups"]) t[k] = sum(r, k);
  t.countError = sum(r, "countError") / r.length;
  t.asked = r.filter((x) => x.trouble).length;
  t.time = mid(r.map((x) => x.seconds));
  t.slowest = Math.max(...r.map((x) => x.seconds));
  return t;
}
export function report(set) {
  const at = (f) => fileURLToPath(new URL(f, import.meta.url)),
    r = JSON.parse(readFileSync(at(`../reports/${set}.json`), "utf8")),
    t = total(r),
    kinds = Object.keys(NAMES).filter((k) => r.some((x) => x.kind === k));
  const line = (name, x) => `| ${name} | ${x.photos} | ${x.items} | ${x.found} (${pct(x.found, x.items)}) | ${x.missed} | ${x.invented} | ${x.misgrouped} (${pct(x.misgrouped, x.found)}) | ${x.countError.toFixed(1)} | ${x.exact} of ${x.photos} | ${x.asked} |`;
  const text = `# Result on the ${set} photos

| Kind of photo | Photos | Items | Found | Missed | Invented | Wrong group | Average count error | Exactly right | Asked for a better photo |
|---|---|---|---|---|---|---|---|---|---|
${kinds.map((k) => line(NAMES[k], total(r.filter((x) => x.kind === k)))).join("\n")}
${line("**All photos**", t)}

- Marked "please check": ${t.inventedChecked} of ${t.invented} invented marks (${pct(t.inventedChecked, t.invented)}), ${t.misgroupedChecked} of ${t.misgrouped} grouping mistakes (${pct(t.misgroupedChecked, t.misgrouped)}). In all, ${t.checked} of ${t.marks} marks asked for a check (${pct(t.checked, t.marks)}).
- Groups: ${t.trueGroups} true groups, ${t.appGroups} groups in the app.
- Time per photo: ${t.time.toFixed(1)} s in the middle, ${t.slowest.toFixed(1)} s at most.

## Every photo

| Photo | Kind | Items | App's count | Found | Missed | Invented | Wrong group | Asked |
|---|---|---|---|---|---|---|---|---|
${r.map((x) => `| ${x.id} | ${x.kind} | ${x.items} | ${x.marks} | ${x.found} | ${x.missed} | ${x.invented} | ${x.misgrouped} | ${x.trouble} |`).join("\n")}
`;
  writeFileSync(at(`../reports/${set}.md`), text);
  console.log(text.split("## Every photo")[0]);
  return t;
}
if (process.argv[1]?.endsWith("report.mjs")) report(process.argv[2] ?? "build");
