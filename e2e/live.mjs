// A short check of the published site.   node e2e/live.mjs [address]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { counted, marks, visit } from "./recorder.mjs";
const home = process.argv[2] ?? "https://jigar48.github.io/shelfdots/",
  b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined }),
  c = await b.newContext({ viewport: { width: 1360, height: 900 } }),
  seen = [];
c.on("request", (r) => seen.push([r.method(), r.url(), r.postData()?.length ?? 0]));
const p = await visit(c, home);
await p.locator("#samples button").first().click();
await counted(p);
const n = (await marks(p)).length;
assert.ok(n > 5);
await p.locator(".ticket .name").first().click();
await p.keyboard.type("Sports bottle");
await p.keyboard.press("Enter");
assert.equal(await p.locator(".ticket .name").first().inputValue(), "Sports bottle");
await p.waitForFunction(async () => (await Promise.all(["models/find.onnx", "models/look.onnx"].map((f) => caches.match(new URL(f, location.href).href)))).every(Boolean));
const bad = seen.filter(([m, u, size]) => m !== "GET" || size || !/^(blob:|data:)/.test(u) && !u.startsWith(home));
assert.deepEqual(bad, []);
await c.setOffline(true);
await p.reload();
await p.locator("#samples button").nth(1).click();
await counted(p);
assert.ok((await marks(p)).length > 0);
console.log(`Live site works: ${n} items, ${seen.length} requests, all to this site, and it works offline`);
await b.close();
