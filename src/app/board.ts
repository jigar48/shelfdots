import type { Box, Item } from "../types.ts";

/** Sticker colors, with the text color that can be read on each. */
export const COLORS: [string, string][] = [
  ["#ffc93c", "#17211d"], ["#1769d2", "#fff"], ["#e5484d", "#fff"], ["#12805c", "#fff"], ["#ff9ecb", "#17211d"], ["#6b3fc4", "#fff"],
  ["#ff8a1f", "#17211d"], ["#7fd1e8", "#17211d"], ["#8a4b22", "#fff"], ["#b6dc4a", "#17211d"], ["#b01e74", "#fff"], ["#2b3a42", "#fff"],
];
export const color = (n: number) => COLORS[n % COLORS.length]!;

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, set: Record<string, string | number> = {}) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
  return e;
};

export interface Shown {
  item: Item;
  number: number;
  color: number;
  label: string;
}
interface Events {
  tap(item: number, at: DOMRect): void;
  place(x: number, y: number): void;
  remove(item: number): void;
}

/** The photo with its numbered dots. Works with touch, mouse and keyboard. */
export class Board {
  zoom = 1;
  private sheet = document.createElement("div");
  private canvas = document.createElement("canvas");
  private art = svg("svg", { tabindex: 0, role: "application", "aria-label": "Photo with dots. Arrow keys go from dot to dot, Enter opens a dot, Delete removes it, A adds an item." });
  private shown: Shown[] = [];
  private lit: Set<number> | null = null;
  private here: number | null = null;
  private aim: [number, number] | null = null;

  private box: HTMLElement;
  private on: Events;

  constructor(box: HTMLElement, on: Events) {
    this.box = box;
    this.on = on;
    this.sheet.className = "sheet";
    this.sheet.append(this.canvas, this.art);
    box.append(this.sheet);
    this.art.addEventListener("click", (e) => {
      const m = (e.target as Element).closest<SVGGElement>(".mark");
      if (m) return on.tap(Number(m.dataset.id), m.querySelector("circle")!.getBoundingClientRect());
      const r = this.art.getBoundingClientRect();
      on.place(((e.clientX - r.left) / r.width) * this.canvas.width, ((e.clientY - r.top) / r.height) * this.canvas.height);
    });
    this.art.addEventListener("keydown", (e) => this.key(e));
    this.art.addEventListener("blur", () => this.pick(null));
    new ResizeObserver(() => this.fit()).observe(box);
    // Two fingers zoom the photo.
    const fingers = new Map<number, PointerEvent>();
    let start = 0,
      from = 1;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
    };
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      fingers.set(e.pointerId, e);
      [start, from] = [spread(), this.zoom];
    });
    box.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, e);
      if (start) this.setZoom((from * spread()) / start);
    });
    for (const k of ["pointerup", "pointercancel"] as const)
      box.addEventListener(k, (e) => {
        fingers.delete(e.pointerId);
        start = 0;
      });
  }

  photo(source: ImageBitmap) {
    this.canvas.width = source.width;
    this.canvas.height = source.height;
    this.canvas.getContext("2d")!.drawImage(source, 0, 0);
    this.art.setAttribute("viewBox", `0 0 ${source.width} ${source.height}`);
    this.zoom = 1;
    this.draw([]);
    this.fit();
  }
  get picture() {
    return this.canvas;
  }

  /** A small picture of one item. */
  cutout([x, y, w, h]: Box, width = 116, height = 136): string {
    const c = document.createElement("canvas"),
      s = Math.min(width / w, height / h);
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    c.getContext("2d")!.drawImage(this.canvas, x, y, w, h, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  }

  private fit() {
    const { width: w, height: h } = this.canvas,
      room = this.box.clientWidth,
      high = Number.parseFloat(getComputedStyle(this.box).maxHeight) || 600;
    if (!w || !room) return;
    const s = Math.min(room / w, high / h);
    this.sheet.style.width = `${Math.floor(w * s * this.zoom)}px`;
    this.sheet.style.height = `${Math.floor(h * s * this.zoom)}px`;
    this.size();
  }
  setZoom(z: number) {
    const b = this.box,
      cx = (b.scrollLeft + b.clientWidth / 2) / b.scrollWidth,
      cy = (b.scrollTop + b.clientHeight / 2) / b.scrollHeight;
    this.zoom = Math.min(6, Math.max(1, z));
    this.fit();
    b.scrollLeft = cx * b.scrollWidth - b.clientWidth / 2;
    b.scrollTop = cy * b.scrollHeight - b.clientHeight / 2;
  }

  draw(shown: Shown[]) {
    this.shown = shown;
    const shade = svg("rect", { class: "shade", width: "100%", height: "100%" });
    this.art.replaceChildren(
      shade,
      ...shown.map(({ item: i, number, color: c, label }) => {
        const [x, y, w, h] = i.box,
          [fill, ink] = color(c),
          g = svg("g", { class: `mark${i.check ? " ask" : ""}`, role: "img", "aria-label": label, "data-id": i.id, "data-box": i.box.map((v) => v.toFixed(1)).join(" "), "data-group": i.group, "data-check": i.check, "data-by": i.by }),
          dot = svg("g", { class: "dot", transform: `translate(${x + w / 2} ${y + h / 2})` }),
          text = svg("text", { fill: ink });
        text.textContent = String(number);
        dot.append(svg("circle", { r: 1, fill }), text);
        g.append(svg("rect", { x, y, width: w, height: h, rx: Math.min(w, h) * 0.06, stroke: fill, fill: "none", "pointer-events": "none" }), dot);
        return g;
      }),
    );
    this.size();
    this.light(this.lit);
  }
  /** Dots keep a readable size on screen, and shrink a little on crowded shelves so they do not cover the items. */
  private size() {
    const scale = this.sheet.clientWidth / (this.canvas.width || 1);
    if (!scale) return;
    this.art.querySelectorAll<SVGGElement>(".mark").forEach((m, k) => {
      const [, , w, h] = this.shown[k]!.item.box,
        r = Math.min(15, Math.max(8, Math.min(w, h) * scale * 0.34)) / scale,
        [t, dot] = [m.querySelector("text")!, m.querySelector<SVGGElement>(".dot")!];
      dot.setAttribute("transform", dot.getAttribute("transform")!.replace(/ scale.*|$/, ` scale(${r.toFixed(2)})`));
      t.style.fontSize = t.textContent!.length > 2 ? ".88px" : "1.15px";
    });
  }

  /** Lights up some items and dims the rest. */
  light(ids: Set<number> | null) {
    this.lit = ids;
    this.art.classList.toggle("lighting", !!ids);
    for (const m of this.marks()) m.classList.toggle("lit", !!ids?.has(Number(m.dataset.id)));
  }
  private marks = () => this.art.querySelectorAll<SVGGElement>(".mark");
  mark = (id: number) => this.art.querySelector<SVGGElement>(`.mark[data-id="${id}"]`);

  /** Brings an item into view and outlines it. */
  pick(id: number | null) {
    this.here = id;
    for (const m of this.marks()) m.classList.toggle("here", Number(m.dataset.id) === id);
    const m = id === null ? null : this.mark(id);
    if (!m) return;
    const r = m.getBoundingClientRect(),
      b = this.box.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) this.box.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2;
    if (r.top < b.top || r.bottom > b.bottom) this.box.scrollTop += r.top + r.height / 2 - b.top - b.height / 2;
  }
  focus = () => this.art.focus({ preventScroll: true });

  private key(e: KeyboardEvent) {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key],
      mid = (b: Box): [number, number] => [b[0] + b[2] / 2, b[1] + b[3] / 2],
      now = this.shown.find((s) => s.item.id === this.here);
    if (this.aim) {
      const step = this.canvas.width * (e.shiftKey ? 0.005 : 0.02);
      if (way) this.aim = [this.aim[0] + way[0]! * step, this.aim[1] + way[1]! * step];
      else if (e.key === "Enter" || e.key === " ") {
        this.on.place(...this.aim);
        this.aim = null;
      } else if (e.key === "Escape") this.aim = null;
      else return;
      this.drawAim();
    } else if (way) {
      if (!now) this.pick(this.shown[0]?.item.id ?? null);
      else {
        const [x, y] = mid(now.item.box);
        let top = Infinity,
          next: number | null = null;
        for (const s of this.shown) {
          const [a, b] = mid(s.item.box),
            along = (a - x) * way[0]! + (b - y) * way[1]!,
            side = Math.abs((a - x) * way[1]!) + Math.abs((b - y) * way[0]!);
          if (along > 1 && along + side * 2.5 < top) [top, next] = [along + side * 2.5, s.item.id];
        }
        if (next !== null) this.pick(next);
      }
    } else if ((e.key === "Enter" || e.key === " ") && now) this.on.tap(now.item.id, this.mark(now.item.id)!.querySelector("circle")!.getBoundingClientRect());
    else if ((e.key === "Delete" || e.key === "Backspace") && now) this.on.remove(now.item.id);
    else if (e.key.toLowerCase() === "a" && !e.ctrlKey && !e.metaKey) {
      this.aim = now ? mid(now.item.box) : [this.canvas.width / 2, this.canvas.height / 2];
      this.drawAim();
    } else return;
    e.preventDefault();
  }
  private drawAim() {
    this.art.querySelector(".cross")?.remove();
    if (!this.aim) return;
    const [x, y] = this.aim,
      s = this.canvas.width * 0.02;
    this.art.append(svg("path", { class: "cross", d: `M${x - s} ${y}h${2 * s}M${x} ${y - s}v${2 * s}` }));
  }
}
