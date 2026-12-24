// Writes the credits of all photos: bench/CREDITS.md and public/samples/CREDITS.md.   node scripts/credits.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
const at = (f) => new URL(`../${f}`, import.meta.url),
  read = (s) => JSON.parse(readFileSync(at(`bench/${s}/photos.json`), "utf8")),
  clean = (t) => t.replace(/[\r\n|[\]<>]+/g, " ").trim() || "Untitled",
  head = "| Photo | By | License | Changed |\n|---|---|---|---|\n",
  line = (p) => `| [${clean(p.title)}](${p.url}) | ${clean(p.author)} | [${p.license}](https://creativecommons.org/licenses/by/2.0/) | ${p.crop ? "cropped" : "no"} |`;
const all = Object.fromEntries(["build", "check", "sealed"].map((s) => [s, read(s)]));
writeFileSync(
  at("bench/CREDITS.md"),
  `# Test photos\n\nAll photos come from Flickr through [Open Images V7](https://storage.googleapis.com/openimages/web/index.html). Thank you to every photographer.\n\n${Object.entries(all)
    .map(([s, l]) => `## ${s} (${l.length} photos)\n\n${head}${l.map(line).join("\n")}\n`)
    .join("\n")}`,
);
if (existsSync(at("public/samples"))) {
  const used = readdirSync(at("public/samples")).filter((f) => f.endsWith(".jpg")).map((f) => f.slice(0, -4));
  writeFileSync(at("public/samples/CREDITS.md"), `# Sample photos\n\n${head}${all.build.filter((p) => used.includes(p.id)).map(line).join("\n")}\n`);
}
