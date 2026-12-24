import type * as Ort from "onnxruntime-web";
import type { Box, Found, Item } from "../types.ts";
import { best, cut, inOrder, median, parts, type Hit } from "./boxes.ts";
import { fits, group, margin } from "./groups.ts";
import { SET } from "./set.ts";
import { measure, trouble } from "./quality.ts";

const grey = "rgb(114,114,114)";

export function finder(ort: typeof Ort, find: Ort.InferenceSession, look: Ort.InferenceSession) {
  const canvas = (w: number, h: number) => {
    const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true, alpha: false })!;
    c.imageSmoothingQuality = "high";
    return c;
  };
  const view = canvas(SET.view, SET.view),
    crop = canvas(SET.crop, SET.crop);
  const pixels = (c: OffscreenCanvasRenderingContext2D, size: number, out: Float32Array, at: number) => {
    const { data } = c.getImageData(0, 0, size, size),
      n = size * size;
    for (let i = 0; i < n; i++) {
      out[at + i] = data[4 * i]! / 255;
      out[at + n + i] = data[4 * i + 1]! / 255;
      out[at + 2 * n + i] = data[4 * i + 2]! / 255;
    }
  };

  /** Runs the finding model on one part of the photo. */
  async function see(photo: ImageBitmap, [x, y, w, h]: Box): Promise<Hit[]> {
    const s = SET.view / Math.max(w, h);
    view.fillStyle = grey;
    view.fillRect(0, 0, SET.view, SET.view);
    view.drawImage(photo, x, y, w, h, 0, 0, Math.round(w * s), Math.round(h * s));
    const input = new Float32Array(3 * SET.view * SET.view);
    pixels(view, SET.view, input, 0);
    const out = await find.run({ [find.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, SET.view, SET.view]) }),
      logits = out.logits!.data as Float32Array,
      b = out.boxes!.data as Float32Array,
      hits: Hit[] = [];
    for (let i = 0; i < logits.length; i++) {
      const sure = 1 / (1 + Math.exp(-logits[i]!));
      if (sure < SET.hint) continue;
      const k = SET.view / s,
        bw = b[4 * i + 2]! * k,
        bh = b[4 * i + 3]! * k,
        x0 = Math.max(0, b[4 * i]! * k - bw / 2),
        y0 = Math.max(0, b[4 * i + 1]! * k - bh / 2),
        x1 = Math.min(w, b[4 * i]! * k + bw / 2),
        y1 = Math.min(h, b[4 * i + 1]! * k + bh / 2);
      if (x1 - x0 > 2 && y1 - y0 > 2) hits.push({ box: [x + x0, y + y0, x1 - x0, y1 - y0], sure });
    }
    return hits;
  }

  /** Turns each box into a list of numbers that is close for items that look the same. */
  async function looks(photo: ImageBitmap, boxes: Box[]): Promise<Float32Array[]> {
    const n = 3 * SET.crop * SET.crop,
      out: Float32Array[] = [];
    for (let from = 0; from < boxes.length; from += 16) {
      const some = boxes.slice(from, from + 16),
        input = new Float32Array(n * some.length);
      some.forEach(([x, y, w, h], k) => {
        const s = SET.crop / Math.max(w, h),
          cw = Math.max(1, Math.round(w * s)),
          ch = Math.max(1, Math.round(h * s));
        crop.fillStyle = grey;
        crop.fillRect(0, 0, SET.crop, SET.crop);
        crop.drawImage(photo, x, y, w, h, Math.floor((SET.crop - cw) / 2), Math.floor((SET.crop - ch) / 2), cw, ch);
        pixels(crop, SET.crop, input, k * n);
      });
      const r = await look.run({ [look.inputNames[0]!]: new ort.Tensor("float32", input, [some.length, 3, SET.crop, SET.crop]) }),
        all = r[look.outputNames[0]!]!.data as Float32Array,
        d = all.length / some.length;
      some.forEach((_, k) => out.push(all.slice(k * d, (k + 1) * d)));
    }
    return out;
  }

  async function locate(photo: ImageBitmap): Promise<Hit[]> {
    const { width: w, height: h } = photo,
      whole: Box = [0, 0, w, h],
      first = await see(photo, whole),
      kept = best(
        first.filter((x) => x.sure >= SET.keep),
        SET.same,
        SET.inside,
      ),
      size = (median(kept.map((k) => Math.min(k.box[2], k.box[3]))) * SET.view) / Math.max(w, h);
    if (kept.length < 6 || size > SET.close) return first;
    const all = [...first];
    for (const p of parts(w, h, size < SET.close / 2 ? 3 : 2)) all.push(...(await see(photo, p)).filter((x) => !cut(x.box, p, w, h)));
    return all;
  }

  async function find1(photo: ImageBitmap): Promise<Found> {
    const began = performance.now(),
      { width: w, height: h } = photo,
      s = Math.min(1, 800 / Math.max(w, h)),
      small = canvas(Math.max(40, Math.round(w * s)), Math.max(40, Math.round(h * s)));
    small.drawImage(photo, 0, 0, small.canvas.width, small.canvas.height);
    const q = measure(small.getImageData(0, 0, small.canvas.width, small.canvas.height).data, small.canvas.width, small.canvas.height),
      hits = await locate(photo),
      marked = inOrder(
        best(
          hits.filter((x) => x.sure >= SET.keep),
          SET.same,
          SET.inside,
        ),
      ),
      look1 = await looks(
        photo,
        marked.map((m) => m.box),
      ),
      table = fits(marked.map((m, i) => ({ look: look1[i]!, box: m.box }))),
      of = group(table, SET.alike);
    return {
      items: marked.map((m, i) => {
        const check: Item["check"] = m.sure < SET.sure ? "item" : margin(i, table, of, SET.alike) < SET.clear ? "group" : "";
        return { box: m.box, sure: m.sure, group: of[i]!, check, look: look1[i]! };
      }),
      spare: best(hits, SET.same).map((x) => x.box),
      trouble: trouble(q, marked.length, median(marked.map((m) => Math.min(m.box[2], m.box[3]))) / Math.max(w, h)),
      seconds: (performance.now() - began) / 1000,
    };
  }
  return { find: find1, looks };
}
