import "./style.css";
import { iou, median } from "../find/boxes.ts";
import { fit } from "../find/groups.ts";
import { SET } from "../find/set.ts";
import { cost, csv, letter, money, reorder, rows, whole, type Row } from "../stock.ts";
import type { Box, Found, FromWorker, Group, Item, ToWorker, Trouble } from "../types.ts";
import { Board, color } from "./board.ts";
import { cash, download, pdf } from "./save.ts";
import { SAMPLES } from "./samples.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, set: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  Object.assign(e, set);
  e.append(...kids);
  return e;
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const BASE = new URL(import.meta.env.BASE_URL, location.href).href;
const LONG = 2400;

// ---------- What is on screen ----------
let items: Item[] = [],
  groups: Group[] = [],
  spare: Box[] = [],
  lit: number | "checks" | null = null,
  job = 0,
  nextId = 1,
  past: string[] = [];
const looks = new Map<number, Float32Array>();
const board = new Board($("board"), { tap: openMenu, place: addAt, remove: (id) => removeItem(id) });

const snapshot = () => JSON.stringify({ items: items.map(({ look: _, ...i }) => i), groups });
function change(f: () => void) {
  past.push(snapshot());
  if (past.length > 100) past.shift();
  f();
  // A group without items goes away, unless the person gave it a name: "0 left" is worth knowing.
  groups = groups.filter((g) => g.name.trim() || items.some((i) => i.group === g.id));
  show();
}
$("undo").onclick = () => {
  const p = past.pop();
  if (!p) return;
  const old = JSON.parse(p) as { items: Item[]; groups: Group[] };
  items = old.items.map((i) => ({ ...i, look: looks.get(i.id) }));
  groups = old.groups;
  closeMenu();
  show();
};

// ---------- The AI ----------
let worker: Worker | undefined, ready: Promise<void> | undefined;
const waiting = new Map<number, (look: Float32Array) => void>();
let onFound: ((f: Found) => void) | undefined, onTrouble: ((where: "load" | "photo") => void) | undefined;
const ask = (m: ToWorker, move: Transferable[] = []) => worker!.postMessage(m, move);

function wake(): Promise<void> {
  return (ready ??= new Promise((ok) => {
    worker = new Worker(new URL("../worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
      if (m.is === "loading") progress(m.done / m.all, `Getting the AI ready: ${Math.round(m.done / 1e6)} of ${Math.round(m.all / 1e6)} MB, only this once`);
      else if (m.is === "ready") {
        navigator.serviceWorker?.controller?.postMessage("keep");
        ok();
      } else if (m.is === "found") m.job === job && onFound?.(m.found);
      else if (m.is === "look") waiting.get(m.id)?.(m.look);
      else onTrouble?.(m.where);
    };
    worker.onerror = () => onTrouble?.("load");
    ask({ do: "load", base: BASE });
  }));
}

function progress(share: number | null, text: string) {
  $("working").hidden = false;
  $("working").classList.toggle("wait", share === null);
  ($("working").firstElementChild as HTMLElement).style.width = share === null ? "" : `${Math.round(share * 100)}%`;
  if ($("status").textContent !== text) $("status").textContent = text;
}

const TROUBLE: Record<Trouble, string> = {
  blurred: "This photo looks blurred. Hold the phone still and try again for a better count.",
  dark: "This photo is very dark. Turn on a light and try again for a better count.",
  bright: "This photo is washed out by light. Try again from another angle.",
  crowded: "Too many small items for one good count. Take a photo of one shelf at a time.",
};

// ---------- Opening a photo ----------
function problem(text: string) {
  $("problem").textContent = text;
  $("problem").hidden = !text;
}
async function open(file: Blob) {
  problem("");
  let photo: ImageBitmap;
  try {
    // The browser turns the photo upright. Only the picture itself goes on from here, without location or camera data.
    const full = await createImageBitmap(file, { imageOrientation: "from-image" }),
      s = Math.min(1, LONG / Math.max(full.width, full.height));
    photo = s < 1 ? await createImageBitmap(full, { resizeWidth: Math.round(full.width * s), resizeHeight: Math.round(full.height * s), resizeQuality: "high" }) : full;
    if (Math.min(photo.width, photo.height) < 64) throw new Error("tiny");
  } catch {
    home();
    problem("This file could not be opened as a photo. Try a JPG, PNG or WebP.");
    return;
  }
  const mine = ++job;
  [items, groups, spare, past, lit] = [[], [], [], [], null];
  looks.clear();
  closeMenu();
  $("start").hidden = true;
  $("work").hidden = $("again").hidden = false;
  $("work").dataset.state = "busy";
  $("better").hidden = true;
  $("side").hidden = true;
  $("tip").hidden = true;
  board.photo(photo);
  $("undo").toggleAttribute("disabled", true);
  scrollTo(0, 0);
  progress(null, "Getting the AI ready");
  const found = await new Promise<Found | "load" | "photo">((done) => {
    onFound = done;
    onTrouble = done;
    void wake().then(() => {
      if (mine !== job) return;
      progress(null, "Finding the items");
      ask({ do: "find", job, photo }, [photo]);
    });
  });
  if (mine !== job) return;
  $("working").hidden = true;
  if (typeof found === "string") {
    home();
    $("work").dataset.state = "failed";
    if (found === "load") [ready, worker] = [undefined, void worker?.terminate()];
    problem(found === "load" ? "The AI could not be loaded. Check your internet and try again." : "Something went wrong with this photo. Please try another one.");
    return;
  }
  spare = found.spare;
  const many = found.items.reduce((n, i) => Math.max(n, i.group + 1), 0);
  groups = Array.from({ length: many }, (_, k) => fresh(k));
  items = found.items.map((f) => {
    const id = nextId++;
    looks.set(id, f.look);
    return { id, box: f.box, sure: f.sure, group: groups[f.group]!.id, check: f.check, by: "ai", look: f.look };
  });
  $("side").hidden = $("tip").hidden = false;
  if (found.trouble) {
    $("better").hidden = false;
    $("better").firstElementChild!.textContent = TROUBLE[found.trouble];
  }
  Object.assign($("work").dataset, { state: "done", trouble: found.trouble ?? "", seconds: found.seconds.toFixed(2) });
  show();
}
const fresh = (n: number): Group => ({ id: nextId++, color: n, name: "", deep: 1, low: null, full: null, price: null });
const freeColor = () => {
  for (let n = 0; ; n++) if (!groups.some((g) => g.color === n)) return n;
};
function home() {
  job++;
  closeMenu();
  $("start").hidden = false;
  $("work").hidden = $("again").hidden = true;
  $("work").dataset.state = "";
}

// ---------- Drawing ----------
function show() {
  const all = rows(groups, items),
    order = new Map<number, number>();
  if (lit === "checks" ? !items.some((i) => i.check) : lit !== null && !groups.some((g) => g.id === lit)) lit = null;
  const place = new Map(groups.map((g, n) => [g.id, n]));
  board.draw(
    items.map((item) => {
      const n = (order.get(item.group) ?? 0) + 1,
        r = all[place.get(item.group)!]!;
      order.set(item.group, n);
      return { item, number: n, color: r.group.color, label: `${r.title}, number ${n}${item.check ? ", please check" : ""}` };
    }),
  );
  light();
  const check = items.filter((i) => i.check).length;
  $("status").textContent = items.length ? `${plural(items.length, "item")} in ${plural(new Set(items.map((i) => i.group)).size, "group")}` : "No items found";
  $("sum").textContent = items.length ? "Visible items only. Type how many rows deep the shelf is to get a total. Tap a number to see what was counted." : "Nothing to count here. Tap an item in the photo to add it by hand.";
  $("checks").hidden = !check;
  $("checks").textContent = `${check} to check`;
  $("undo").toggleAttribute("disabled", !past.length);
  drawTickets(all);
  drawList(all);
}
function light() {
  board.light(lit === null ? null : new Set(items.filter((i) => (lit === "checks" ? i.check : i.group === lit)).map((i) => i.id)));
  for (const b of $("groups").querySelectorAll<HTMLElement>(".count")) b.setAttribute("aria-pressed", String(Number(b.dataset.group) === lit));
  $("checks").setAttribute("aria-pressed", String(lit === "checks"));
}
$("checks").onclick = () => {
  lit = lit === "checks" ? null : "checks";
  light();
};

const tickets = new Map<number, { el: HTMLLIElement; update(r: Row): void }>();
function drawTickets(all: Row[]) {
  const keep = new Set(groups.map((g) => g.id));
  for (const [id, t] of tickets) if (!keep.has(id)) (t.el.remove(), tickets.delete(id));
  all.forEach((r, n) => {
    let t = tickets.get(r.group.id);
    if (!t) tickets.set(r.group.id, (t = ticket(r.group.id)));
    t.update(r);
    if ($("groups").children[n] !== t.el) $("groups").insertBefore(t.el, $("groups").children[n] ?? null);
  });
}
// No short form here: a handler that returns false would stop every key.
const enter = (e: KeyboardEvent) => {
  if (e.key === "Enter") (e.target as HTMLElement).blur();
};
const groupOf = (id: number) => groups.find((g) => g.id === id)!;

function ticket(id: number) {
  const pic = make("img", { className: "pic", alt: "" }),
    name = make("input", { className: "name", type: "text", maxLength: 60, autocomplete: "off" }),
    n = make("span"),
    dot = make("i"),
    count = make("button", { className: "count" }, n, dot),
    number = (cls: string) => make("input", { className: cls, type: "text", inputMode: "numeric", maxLength: 5, autocomplete: "off" }),
    [deep, low, full] = [number("deep"), number("lowat"), number("full")],
    total = make("span", { className: "total" }),
    flag = make("span", { className: "low", textContent: "Low" }),
    join = make("select", { className: "join" }),
    el = make("li", { className: "ticket" }, pic, name, count, make("div", { className: "set" }, make("label", {}, "Rows deep", deep), total, make("label", {}, "Low at", low), make("label", {}, "Fill up to", full), flag, join));
  el.dataset.group = count.dataset.group = String(id);
  let shown = -1;
  count.onclick = () => {
    lit = lit === id ? null : id;
    light();
    const first = items.find((i) => i.group === id);
    if (lit === id && first) board.pick(first.id), board.pick(null);
  };
  name.onchange = () => change(() => (groupOf(id).name = name.value.trim()));
  deep.onchange = () => change(() => (groupOf(id).deep = whole(deep.value, 1) ?? 1));
  low.onchange = () => change(() => (groupOf(id).low = whole(low.value)));
  full.onchange = () => change(() => (groupOf(id).full = whole(full.value)));
  for (const i of [name, deep, low, full]) i.onkeydown = enter;
  join.onchange = () => {
    const into = Number(join.value);
    change(() => {
      for (const i of items) if (i.group === id) i.group = into;
      const [a, b] = [groupOf(id), groupOf(into)];
      b.name ||= a.name;
      b.low ??= a.low;
      b.full ??= a.full;
      a.name = "";
    });
  };
  return {
    el,
    update(r: Row) {
      const g = r.group,
        [fill, ink] = color(g.color),
        set = (e: HTMLInputElement, v: string) => document.activeElement !== e && (e.value = v);
      set(name, g.name);
      name.placeholder = `Name group ${r.letter}`;
      name.setAttribute("aria-label", `Name of group ${r.letter}`);
      n.textContent = String(r.seen);
      dot.textContent = r.letter;
      dot.style.background = fill;
      dot.style.color = ink;
      count.setAttribute("aria-label", `${r.seen} visible, show them in the photo`);
      set(deep, String(g.deep));
      set(low, g.low === null ? "" : String(g.low));
      set(full, g.full === null ? "" : String(g.full));
      total.textContent = g.deep > 1 ? `${r.seen} × ${g.deep} = ${r.total}` : "";
      flag.hidden = !r.low;
      join.hidden = groups.length < 2;
      join.setAttribute("aria-label", `Join group ${r.letter} with another group`);
      join.replaceChildren(make("option", { value: "", textContent: "Same as" }), ...groups.flatMap((o, k) => (o.id === id ? [] : [make("option", { value: String(o.id), textContent: o.name || `Group ${letter(k)}` })])));
      const face = items.filter((i) => i.group === id).sort((a, b) => b.sure - a.sure)[0];
      if (face && shown !== face.id) {
        shown = face.id;
        pic.src = board.cutout(face.box);
      }
    },
  };
}

function drawList(all: Row[]) {
  const list = reorder(all),
    coin = $<HTMLSelectElement>("coin").value,
    box = $("list");
  $("to-list").textContent = list.length ? `Reorder list: ${list.length}` : "Reorder list";
  document.querySelector<HTMLElement>(".coin")!.hidden = !list.length;
  if (!list.length) {
    box.replaceChildren(make("p", { className: "hint", textContent: groups.some((g) => g.low !== null) ? "Nothing is low." : "Fill in “Low at” for a group. When its total is at or under that number, it appears here." }));
    return;
  }
  // Keep the cursor where it is while the sums change.
  const active = (document.activeElement as HTMLElement | null)?.dataset?.price;
  const body = list.map((r) => {
    const price = make("input", { type: "text", inputMode: "decimal", maxLength: 10, value: r.group.price === null ? "" : r.group.price.toFixed(2), placeholder: "0.00" });
    price.dataset.price = String(r.group.id);
    price.setAttribute("aria-label", `Price of one ${r.title}`);
    price.onchange = () => change(() => (groupOf(r.group.id).price = money(price.value)));
    price.onkeydown = enter;
    return make("tr", {}, make("td", { textContent: r.title }), make("td", { textContent: String(r.total) }), make("td", { className: "need", textContent: String(r.order) }), make("td", {}, price), make("td", { textContent: r.cost === null ? "" : cash(coin, r.cost) }));
  });
  const table = make("table", {}, make("thead", {}, make("tr", {}, ...["Item", "Have", "Order", "Price each", "Cost"].map((t) => make("th", { textContent: t, scope: "col" })))), make("tbody", {}, ...body));
  if (list.some((r) => r.cost !== null)) table.append(make("tfoot", {}, make("tr", {}, make("td", { textContent: "Total", colSpan: 4 }), make("td", { textContent: cash(coin, cost(list)) }))));
  box.replaceChildren(table);
  if (active) box.querySelector<HTMLInputElement>(`[data-price="${active}"]`)?.focus();
}
$("to-list").onclick = () => {
  // On a phone the photo stays on top, so the list goes right under it.
  $("reorder").style.scrollMarginTop = innerWidth <= 860 ? `${$("photo").offsetHeight + 8}px` : "";
  $("reorder").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
$("coin").onchange = () => show();

// ---------- Fixing by hand ----------
function removeItem(id: number) {
  closeMenu();
  change(() => (items = items.filter((i) => i.id !== id)));
}
function openMenu(id: number, at: DOMRect) {
  const i = items.find((x) => x.id === id);
  if (!i) return;
  const menu = $("menu"),
    n = groups.findIndex((g) => g.id === i.group),
    name = (g: Group, k: number) => g.name || `Group ${letter(k)}`,
    move = make("select", { id: "move" }, ...groups.map((g, k) => make("option", { value: String(g.id), textContent: name(g, k), selected: g.id === i.group })), make("option", { value: "new", textContent: "A new group" })),
    kids: Node[] = [make("p", { textContent: name(groups[n]!, n) })];
  board.pick(id);
  if (i.check) {
    kids.push(make("p", { className: "why", textContent: i.check === "item" ? "Please check: is this one item?" : "Please check: is it in the right group?" }));
    kids.push(make("button", { textContent: "It's right", onclick: () => (closeMenu(), change(() => (items.find((x) => x.id === id)!.check = ""))) }));
  }
  kids.push(make("button", { className: "danger", textContent: "Remove", onclick: () => removeItem(id) }), make("label", {}, "Move to", move));
  move.onchange = () => {
    closeMenu();
    change(() => {
      const it = items.find((x) => x.id === id)!;
      if (move.value === "new") groups.push(fresh(freeColor()));
      it.group = move.value === "new" ? groups[groups.length - 1]!.id : Number(move.value);
      it.check = "";
    });
  };
  menu.replaceChildren(...kids);
  menu.hidden = false;
  const { width: w, height: h } = menu.getBoundingClientRect(),
    x = Math.min(innerWidth - w - 8, Math.max(8, at.left + at.width / 2 - w / 2)),
    y = at.bottom + 8 + h < innerHeight ? at.bottom + 8 : Math.max(8, at.top - h - 8);
  Object.assign(menu.style, { left: `${x}px`, top: `${y}px` });
  menu.querySelector("button")!.focus({ preventScroll: true });
}
function closeMenu(back = false) {
  if ($("menu").hidden) return;
  $("menu").hidden = true;
  if (back) board.focus();
  else board.pick(null);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu(true);
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && !(e.target instanceof HTMLInputElement)) $("undo").click();
});
document.addEventListener("pointerdown", (e) => !(e.target as Element).closest("#menu, .mark") && closeMenu(), true);
$("board").addEventListener("scroll", () => closeMenu());

/** Adds an item where the person tapped. A weak find there gives the size; otherwise its neighbors do. */
async function addAt(x: number, y: number) {
  if ($("work").dataset.state !== "done") return;
  const has = ([a, b, w, h]: Box) => x >= a && x <= a + w && y >= b && y <= b + h,
    far = ([a, b, w, h]: Box) => Math.hypot(a + w / 2 - x, b + h / 2 - y),
    near = [...items].sort((a, b) => far(a.box) - far(b.box)).slice(0, 5),
    { width: W, height: H } = board.picture;
  const size = near.length ? [median(near.map((i) => i.box[2])), median(near.map((i) => i.box[3]))] : [W * 0.1, H * 0.1],
    hint = spare.filter((b) => has(b) && b[2] * b[3] < size[0]! * size[1]! * 4 && items.every((i) => iou(i.box, b) < 0.5)).sort((a, b) => far(a) - far(b))[0],
    [w, h] = [Math.min(W, size[0]!), Math.min(H, size[1]!)],
    box: Box = hint ?? [Math.min(W - w, Math.max(0, x - w / 2)), Math.min(H - h, Math.max(0, y - h / 2)), w, h],
    id = nextId++,
    mine = job;
  const look = await new Promise<Float32Array>((ok) => {
    waiting.set(id, ok);
    ask({ do: "look", job, id, box });
  });
  waiting.delete(id);
  if (mine !== job) return;
  looks.set(id, look);
  // It joins the group it looks most like. When a group is lit, the person is counting that one, so it goes there.
  let top = SET.alike - 0.1,
    to = typeof lit === "number" ? lit : null;
  if (to === null)
    for (const g of groups) {
      const all = items.filter((i) => i.group === g.id && i.look),
        s = all.reduce((n, i) => n + fit({ look, box }, { look: i.look!, box: i.box }), 0) / (all.length || 1);
      if (all.length && s > top) [top, to] = [s, g.id];
    }
  change(() => {
    if (to === null) {
      const g = fresh(freeColor());
      groups.push(g);
      to = g.id;
    }
    items.push({ id, box, group: to, sure: 1, check: "", by: "hand", look });
  });
  openMenu(id, board.mark(id)!.querySelector("circle")!.getBoundingClientRect());
}

// ---------- Saving ----------
const stamp = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
$("csv").onclick = () => download(csv(rows(groups, items)), "text/csv;charset=utf-8", `shelf-count-${stamp(new Date())}.csv`);
$("pdf").onclick = async () => {
  const src = board.picture,
    s = Math.min(1, 1600 / Math.max(src.width, src.height)),
    c = document.createElement("canvas"),
    g = c.getContext("2d")!,
    order = new Map<number, number>(),
    now = new Date();
  c.width = Math.round(src.width * s);
  c.height = Math.round(src.height * s);
  g.drawImage(src, 0, 0, c.width, c.height);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const i of items) {
    const n = (order.get(i.group) ?? 0) + 1,
      [fill, ink] = color(groupOf(i.group).color),
      [x, y, w, h] = i.box.map((v) => v * s) as Box,
      r = Math.min(26, Math.max(11, Math.min(w, h) * 0.3));
    order.set(i.group, n);
    g.beginPath();
    g.arc(x + w / 2, y + h / 2, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = r * 0.17;
    g.setLineDash(i.check ? [r * 0.4, r * 0.28] : []);
    g.strokeStyle = i.check ? "#17211d" : "#fff";
    g.stroke();
    g.fillStyle = ink;
    g.font = `680 ${r * (n > 99 ? 0.85 : 1.1)}px Onest, sans-serif`;
    g.fillText(String(n), x + w / 2, y + h / 2 + r * 0.05);
  }
  download((await pdf(c, rows(groups, items), $<HTMLSelectElement>("coin").value, now)) as BlobPart, "application/pdf", `shelf-count-${stamp(now)}.pdf`);
};

// ---------- Start page ----------
const pickers = { choose: "file", camera: "shot", retake: "shot" } as const;
for (const [b, input] of Object.entries(pickers)) $(b).onclick = () => $(input).click();
for (const id of ["file", "shot"])
  $<HTMLInputElement>(id).onchange = (e) => {
    const input = e.target as HTMLInputElement,
      f = input.files?.[0];
    input.value = "";
    if (f) void open(f);
  };
$("again").onclick = home;
addEventListener("dragover", (e) => (e.preventDefault(), document.body.classList.add("dragging")));
addEventListener("dragleave", (e) => !e.relatedTarget && document.body.classList.remove("dragging"));
addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  const f = e.dataTransfer?.files[0];
  if (f) void open(f);
});
addEventListener("paste", (e) => {
  const f = [...(e.clipboardData?.files ?? [])][0];
  if (f) void open(f);
});
$("samples").append(
  ...SAMPLES.map(({ file, about }) => {
    const src = `${BASE}samples/${file}`,
      b = make("button", {}, make("img", { src, alt: "", loading: "lazy" }), make("span", { textContent: about }));
    b.onclick = async () => {
      try {
        void open(await (await fetch(src)).blob());
      } catch {
        problem("The sample could not be loaded. Check your internet and try again.");
      }
    };
    return make("li", {}, b);
  }),
);

// The service worker keeps the site on this device. The first visit needs one reload before the AI may use several processor cores.
if (!import.meta.env.DEV && "serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  void sw
    .register(`${BASE}sw.js`)
    .then(async () => {
      await sw.ready;
      if (crossOriginIsolated || sessionStorage.getItem("reloaded")) return;
      if (!sw.controller) await new Promise((r) => sw.addEventListener("controllerchange", r, { once: true }));
      if (!$("start").hidden && !worker) {
        sessionStorage.setItem("reloaded", "1");
        location.reload();
      }
    })
    .catch(() => {});
}
