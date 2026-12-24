import type { Trouble } from "../types.ts";

export interface Quality {
  /** Average brightness, 0 to 1. */
  light: number;
  /** Share of the photo that is washed out. */
  white: number;
  /** How crisp the crispest parts are. */
  sharp: number;
}

/** Measures light and sharpness on a small copy of the photo. `px` is RGBA. */
export function measure(px: Uint8ClampedArray, w: number, h: number): Quality {
  const g = new Float32Array(w * h);
  let sum = 0,
    white = 0;
  for (let i = 0; i < g.length; i++) {
    const v = (px[4 * i]! * 0.299 + px[4 * i + 1]! * 0.587 + px[4 * i + 2]! * 0.114) / 255;
    g[i] = v;
    sum += v;
    if (v > 0.97) white++;
  }
  // Edge strength of each block compared with its own contrast, so a dark or a plain photo is not called blurred.
  const B = 32,
    score: number[] = [];
  for (let y0 = 1; y0 + B < h; y0 += B)
    for (let x0 = 1; x0 + B < w; x0 += B) {
      let m = 0,
        m2 = 0,
        l = 0;
      for (let y = y0; y < y0 + B; y++)
        for (let x = x0; x < x0 + B; x++) {
          const i = y * w + x,
            v = g[i]!;
          m += v;
          m2 += v * v;
          l += (4 * v - g[i - 1]! - g[i + 1]! - g[i - w]! - g[i + w]!) ** 2;
        }
      const n = B * B,
        spread = m2 / n - (m / n) ** 2;
      if (spread > 0.0008) score.push(l / n / spread);
    }
  score.sort((a, b) => a - b);
  return { light: sum / g.length, white: white / g.length, sharp: score.length < 6 ? 1 : score[Math.floor(score.length * 0.8)]! };
}

/** Limits were set on practice photos. */
export const LIMIT = { dark: 0.16, white: 0.45, blur: 0.06, tiny: 0.016, many: 260 };

export function trouble(q: Quality, count: number, itemSize: number): Trouble | null {
  if (q.light < LIMIT.dark) return "dark";
  if (q.white > LIMIT.white) return "bright";
  if (q.sharp < LIMIT.blur) return "blurred";
  if (count > LIMIT.many || (count > 40 && itemSize < LIMIT.tiny)) return "crowded";
  return null;
}
