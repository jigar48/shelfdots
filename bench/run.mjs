// Runs the finished app on a set of marked photos, the way a person would: it chooses the file and reads the dots on screen.
//   npm run build && node bench/run.mjs build        (or: check, sealed)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { counted, marks, start, visit } from "../e2e/recorder.mjs";
import { score } from "./score.ts";

const set = process.argv[2] ?? "build",
  at = (f) => fileURLToPath(new URL(f, import.meta.url)),
  out = at(`../reports/${set}.json`);
if (set === "sealed" && existsSync(out)) throw new Error("The sealed photos were already run once. That result stands.");
const photos = JSON.parse(readFileSync(at(`${set}/photos.json`), "utf8")),
  answers = JSON.parse(readFileSync(at(`${set}/answers.json`), "utf8")),
  s = await start(4180),
  p = await visit(await s.browser.newContext({ viewport: { width: 1360, height: 900 } }), s.home),
  results = [];
for (const { id, kind } of photos) {
  await p.locator("#file").setInputFiles(at(`${set}/photos/${id}.jpg`));
  await p.waitForFunction(() => ["done", "failed"].includes(document.querySelector("#work").dataset.state));
  await counted(p);
  const { trouble, seconds } = await p.evaluate(() => ({ ...document.querySelector("#work").dataset })),
    found = await marks(p);
  results.push({ id, kind, trouble, seconds: Number(seconds), ...score(found, answers[id]), marked: found.map((m) => [...m.box, m.group, m.check]) });
  await p.evaluate(() => (document.querySelector("#work").dataset.state = ""));
  await p.locator("#again").click();
}
if (s.leaks().length) throw new Error("Something was sent during the test.");
await s.stop();
writeFileSync(out, `[\n${results.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
const { report } = await import("./report.mjs");
report(set);
process.exit(0);
