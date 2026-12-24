import { expect, test } from "vitest";
import { measure, trouble } from "../src/find/quality.ts";

/** Checkerboard-like test picture. `soft` averages neighbors, like a blurred lens. */
function picture(light: number, soft: number): [Uint8ClampedArray, number, number] {
  const n = 256,
    g = (x: number, y: number) => ((Math.floor(x / 9) + Math.floor(y / 11)) % 2 ? light * 1.6 : light * 0.4),
    out = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0,
        k = 0;
      for (let dy = -soft; dy <= soft; dy++) for (let dx = -soft; dx <= soft; dx++) (s += g(x + dx + 99, y + dy + 99)), k++;
      out.fill((s / k) * 255, 4 * (y * n + x), 4 * (y * n + x) + 4);
    }
  return [out, n, n];
}
test("a sharp, bright photo is fine", () => expect(trouble(measure(...picture(0.5, 0)), 20, 0.1)).toBeNull());
test("blur, dark and glare are noticed", () => {
  expect(trouble(measure(...picture(0.5, 6)), 20, 0.1)).toBe("blurred");
  expect(trouble(measure(...picture(0.05, 0)), 20, 0.1)).toBe("dark");
  expect(trouble({ light: 0.9, white: 0.7, sharp: 1 }, 5, 0.1)).toBe("bright");
});
test("too many tiny items is noticed", () => expect(trouble({ light: 0.5, white: 0, sharp: 1 }, 300, 0.01)).toBe("crowded"));
