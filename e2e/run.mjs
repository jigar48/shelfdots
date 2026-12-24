// Tests the finished site in a real browser, including the proof that no photo leaves it.   npm run build && npm run test:browser
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { counted, marks, start, visit } from "./recorder.mjs";

const s = await start(4177),
  errors = [],
  tmp = mkdtempSync(join(tmpdir(), "shelfdots-"));
let failed = 0;
const context = async (o = {}) => {
  const c = await s.browser.newContext({ acceptDownloads: true, viewport: { width: 1360, height: 900 }, ...o });
  c.on("weberror", (e) => errors.push(e.error().message));
  c.on("console", (m) => m.type() === "error" && !/net::|Failed to load/.test(m.text()) && errors.push(m.text()));
  return c;
};
const test = async (name, f) => {
  const t = Date.now();
  try {
    await f();
    console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
};
const seenIn = (p, n) => p.locator(".ticket .count span").nth(n).innerText().then(Number);
const save = async (p, id) => {
  const [d] = await Promise.all([p.waitForEvent("download"), p.locator(id).click()]);
  return readFileSync(await d.path());
};
/** A place in the photo, in photo pixels, that no mark covers. */
const free = (p) =>
  p.evaluate(() => {
    const { width: W, height: H } = document.querySelector("#board canvas"),
      dots = [...document.querySelectorAll(".mark circle")].map((c) => c.getBoundingClientRect()),
      r = document.querySelector("#board svg").getBoundingClientRect();
    for (let y = 0.1; y < 0.95; y += 0.04)
      for (let x = 0.05; x < 0.95; x += 0.04) {
        const [cx, cy] = [r.left + x * r.width, r.top + y * r.height];
        if (cy < innerHeight - 10 && cy > 80 && dots.every((d) => Math.hypot(d.left + d.width / 2 - cx, d.top + d.height / 2 - cy) > 25)) return { cx, cy, x: x * W, y: y * H };
      }
  });

const c = await context(),
  p = await visit(c, s.home);
await test("the start page opens, with samples", async () => assert.ok((await p.locator("#samples button").count()) >= 3));
await test("a sample is counted, and the numbers match the dots", async () => {
  await p.locator("#samples button").first().click();
  await counted(p);
  const m = await marks(p),
    counts = (await p.locator(".ticket .count span").allInnerTexts()).map(Number);
  assert.ok(m.length > 5, `only ${m.length} dots`);
  assert.equal(
    counts.reduce((a, b) => a + b),
    m.length,
  );
  assert.match(await p.locator("#status").innerText(), new RegExp(`^${m.length} items in ${counts.length} group`));
  assert.match(await p.locator("#sum").innerText(), /Visible items only/);
});
await test("tapping a count lights up exactly the items it counted", async () => {
  const count = p.locator(".ticket .count").first(),
    group = Number(await count.getAttribute("data-group"));
  await count.click();
  const lit = await p.$$eval(".mark.lit", (l) => l.map((m) => Number(m.dataset.group)));
  assert.equal(lit.length, await seenIn(p, 0));
  assert.ok(lit.every((g) => g === group));
  await count.click();
  assert.equal(await p.locator(".mark.lit").count(), 0);
});
await test("remove, undo and move change the counts at once", async () => {
  const before = await marks(p),
    first = await seenIn(p, 0),
    target = before.find((m) => m.group === before[0].group);
  const id = await p.locator(".ticket .count").first().getAttribute("data-group"),
    mine = before.find((m) => m.group === Number(id));
  assert.ok(target);
  await p.locator(`.mark[data-id="${mine.id}"] text`).click();
  await p.locator("#menu .danger").click();
  assert.equal((await marks(p)).length, before.length - 1);
  assert.equal(await seenIn(p, 0), first - 1);
  await p.locator("#undo").click();
  assert.equal(await seenIn(p, 0), first);
  await p.locator(`.mark[data-id="${mine.id}"] text`).click();
  await p.locator("#move").selectOption("new");
  assert.equal(await seenIn(p, 0), first - 1);
  assert.equal((await marks(p)).length, before.length);
  await p.locator("#undo").click();
});
await test("tapping a missed item adds it", async () => {
  const before = (await marks(p)).length,
    at = await free(p);
  await p.mouse.click(at.cx, at.cy);
  await p.waitForFunction((n) => document.querySelectorAll(".mark").length === n, before + 1);
  const added = (await marks(p)).find((m) => m.by === "hand"),
    [x, y, w, h] = added.box;
  assert.ok(at.x >= x - 2 && at.x <= x + w + 2 && at.y >= y - 2 && at.y <= y + h + 2);
  await p.keyboard.press("Escape");
  await p.locator("#undo").click();
});
await test("names, depth, low stock and the reorder list", async () => {
  const seen = await seenIn(p, 0),
    t = p.locator(".ticket").first();
  // Real key presses: filling the boxes directly once hid a bug that blocked typing.
  const type = async (box, text) => {
    await box.click();
    await p.keyboard.press("Control+A");
    await p.keyboard.type(text);
  };
  await type(t.locator(".name"), "Żurek, 500 g");
  await type(t.locator(".deep"), "3");
  await type(t.locator(".lowat"), String(seen * 3));
  await type(t.locator(".full"), String(seen * 3 + 7));
  await p.keyboard.press("Enter");
  assert.equal(await t.locator(".total").innerText(), `${seen} × 3 = ${seen * 3}`);
  assert.ok(await t.locator(".low").isVisible());
  const line = await p.locator("#list tbody tr").first().innerText();
  assert.match(line, /Żurek/);
  assert.equal(await p.locator("#list .need").first().innerText(), "7");
  await type(p.locator("#list input").first(), "2.5");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.querySelector("#list tfoot")?.textContent.includes("$17.50"));
});
await test("the CSV and the PDF hold the same numbers", async () => {
  const csv = (await save(p, "#csv")).toString("utf8");
  assert.match(csv, /"Żurek, 500 g",\d+,3,\d+,\d+,\d+,Low,7,2.5,17.5/);
  const bytes = await save(p, "#pdf"),
    pdf = await PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount() >= 1);
  const text = pdf.context
    .enumerateIndirectObjects()
    .filter(([, o]) => o instanceof PDFRawStream && !o.dict.toString().includes("Image"))
    .map(([, o]) => {
      try {
        return inflateSync(o.contents).toString("latin1");
      } catch {
        return "";
      }
    })
    .join("\n");
  assert.ok(text.includes(Buffer.from("Reorder list").toString("hex").toUpperCase()) && text.includes(Buffer.from("$17.50").toString("hex").toUpperCase()));
});
await test("everything works with the keyboard alone", async () => {
  const before = (await marks(p)).length;
  await p.locator("#board svg").focus();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  assert.equal(await p.locator(".mark.here").count(), 1);
  await p.keyboard.press("Delete");
  assert.equal((await marks(p)).length, before - 1);
  await p.locator("#board svg").focus();
  await p.keyboard.press("a");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await p.waitForFunction((n) => document.querySelectorAll(".mark").length === n, before);
  await p.keyboard.press("Escape");
});

// A photo with a GPS position in it: a JPG with a hand-made EXIF block.
const secret = "GPS-51.5007N-0.1246W";
function tagged(jpg) {
  const text = Buffer.from(`${secret}\0`),
    tiff = Buffer.alloc(8 + 2 + 12 + 4);
  tiff.write("II*\0", 0, "latin1");
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(1, 8);
  tiff.writeUInt16LE(0x010e, 10);
  tiff.writeUInt16LE(2, 12);
  tiff.writeUInt32LE(text.length, 14);
  tiff.writeUInt32LE(26, 18);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff, text]),
    head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpg.subarray(0, 2), head, body, jpg.subarray(2)]);
}
await test("a photo's location data is not in the saved files", async () => {
  const name = await p.evaluate(() => document.querySelector("#samples img").src),
    file = join(tmp, "gps.jpg"),
    jpg = tagged(readFileSync(new URL(`../dist/samples/${name.split("/").pop()}`, import.meta.url)));
  writeFileSync(file, jpg);
  assert.ok(jpg.includes(secret));
  await p.locator("#again").click();
  await p.locator("#file").setInputFiles(file);
  await counted(p);
  for (const id of ["#pdf", "#csv"]) {
    const out = await save(p, id);
    assert.ok(!out.includes(secret) && !out.includes("Exif"));
  }
});
await test("a file that is not a photo gives a clear message", async () => {
  await p.locator("#again").click();
  await p.locator("#file").setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("hello") });
  await p.waitForFunction(() => !document.querySelector("#problem").hidden);
  assert.match(await p.locator("#problem").innerText(), /could not be opened/);
});
await test("an empty and a dark picture say so", async () => {
  const png = await p.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 600, height: 450 }),
      g = c.getContext("2d");
    g.fillStyle = "#050505";
    g.fillRect(0, 0, 600, 450);
    return c.toDataURL().split(",")[1];
  });
  await p.locator("#file").setInputFiles({ name: "dark.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await counted(p);
  assert.match(await p.locator("#better").innerText(), /dark/);
  assert.equal(await p.locator("#status").innerText(), "No items found");
});
await test("PRIVACY: no request went to another site and nothing was sent", async () => {
  // With spell-check on, typing makes Chromium fetch a dictionary from a Google address.
  await p.locator("#again").click();
  await p.locator("#samples button").first().click();
  await counted(p);
  await p.locator(".ticket .name").first().click();
  await p.keyboard.type("Sports bottle", { delay: 40 });
  await p.keyboard.press("Enter");
  await p.waitForTimeout(1500);
  assert.ok(s.seen.length > 8);
  assert.ok(s.seen.some((r) => r.url.endsWith("find.onnx")));
  assert.deepEqual(s.leaks(), []);
  // The recorder really sees everything: this must be blocked by the page and never leave.
  const blocked = await p.evaluate(() => fetch("https://example.com/", { method: "POST", body: "x" }).then(() => false, () => true));
  assert.ok(blocked);
  assert.deepEqual(s.leaks(), []);
});
await test("PRIVACY: a photo is not kept in browser storage", async () => {
  const kept = await p.evaluate(async () => {
    const urls = [];
    for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) urls.push(r.url);
    return { local: localStorage.length, bases: (await indexedDB.databases()).length, odd: urls.filter((u) => !u.startsWith(location.origin)) };
  });
  assert.deepEqual(kept, { local: 0, bases: 0, odd: [] });
});
await test("it works offline after the first visit", async () => {
  await p.waitForFunction(async () => (await Promise.all(["models/find.onnx", "models/look.onnx"].map((f) => caches.match(new URL(f, location.href).href)))).every(Boolean), null, { timeout: 30000 });
  s.online(false);
  await p.reload();
  await p.locator("#samples button").nth(1).click();
  await counted(p);
  assert.ok((await marks(p)).length > 0);
  s.online(true);
});
await test("it fits a phone, and touch works", async () => {
  const phone = await context({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
    q = await visit(phone, s.home);
  await q.locator("#samples button").first().tap();
  await counted(q);
  assert.equal(await q.evaluate(() => document.documentElement.scrollWidth), 390);
  const n = (await marks(q)).length;
  await q.locator(".mark text").first().tap();
  await q.locator("#menu .danger").tap();
  assert.equal((await marks(q)).length, n - 1);
  const small = await q.$$eval("button, select, input:not([type=file])", (l) => l.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 34).map((e) => e.outerHTML.slice(0, 80)));
  assert.deepEqual(small, []);
  await phone.close();
});
await test("no errors in the console", () => assert.deepEqual(errors.filter((e) => !/Content Security Policy|example\.com/.test(e)), []));
await s.stop();
console.log(failed ? `${failed} failed` : "All browser tests passed");
process.exit(failed ? 1 : 0);
