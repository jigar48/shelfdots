// Serves the finished site and writes down every request the whole browser makes: page, worker, service worker or the browser itself.
import http from "node:http";
import { chromium } from "playwright";
import { preview } from "vite";

export async function start(port, launch = {}) {
  const site = await preview({ preview: { port, strictPort: true }, logLevel: "error" }),
    home = `http://localhost:${port}/`,
    seen = [],
    state = { online: true };
  const recorder = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      seen.push({ method: req.method, url: req.url, body: Buffer.concat(chunks).length });
      if (!state.online || !req.url.startsWith(home)) return res.destroy();
      http
        .get(req.url, { headers: req.headers }, (r) => {
          res.writeHead(r.statusCode, r.headers);
          r.pipe(res);
        })
        .on("error", () => res.destroy());
    });
  });
  for (const kind of ["connect", "upgrade"])
    recorder.on(kind, (req, socket) => {
      seen.push({ method: kind.toUpperCase(), url: req.url, body: 0 });
      socket.destroy();
    });
  await new Promise((r) => recorder.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, ...launch, proxy: { server: `http://127.0.0.1:${recorder.address().port}`, bypass: "<-loopback>" } });
  return {
    home,
    seen,
    browser,
    online: (on) => (state.online = on),
    /** What left the browser that should not have: another site, or anything with content. */
    leaks: () => seen.filter((r) => !r.url.startsWith(home) || r.method !== "GET" || r.body > 0 || r.url.length > 200 || r.url.includes("?")),
    async stop() {
      await browser.close();
      recorder.close();
      await site.close();
    },
  };
}

/** Opens the site and waits until it may use several processor cores. */
export async function visit(context, home) {
  const p = await context.newPage();
  p.setDefaultTimeout(15000);
  await p.goto(home);
  await p.waitForFunction(() => crossOriginIsolated, null, { timeout: 30000 });
  await p.locator("#samples button").first().waitFor();
  return p;
}
export const counted = (p, timeout = 90000) => p.waitForFunction(() => document.querySelector("#work").dataset.state === "done", null, { timeout });
export const marks = (p) =>
  p.$$eval(".mark", (l) => l.map((m) => ({ id: Number(m.dataset.id), box: m.dataset.box.split(" ").map(Number), group: Number(m.dataset.group), check: m.dataset.check, by: m.dataset.by, number: m.textContent })));
