import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { cost, reorder, type Row } from "../stock.ts";

export function download(data: BlobPart, type: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

export const cash = (coin: string, v: number) => `${coin}${v.toFixed(2)}`;
const ink = rgb(0.09, 0.13, 0.11),
  soft = rgb(0.33, 0.38, 0.36),
  pine = rgb(0.07, 0.22, 0.17),
  red = rgb(0.7, 0.15, 0.12),
  line = rgb(0.83, 0.86, 0.84);

/** One sheet with the marked photo, the counts and the reorder list. The photo is drawn again, so it carries no location or camera data. */
export async function pdf(photo: HTMLCanvasElement, all: Row[], coin: string, when: Date): Promise<Uint8Array> {
  const doc = await PDFDocument.create(),
    [plain, bold] = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold)],
    [W, H, M] = [595, 842, 44];
  doc.setTitle("Shelf count");
  let page = doc.addPage([W, H]),
    y = H - M;

  const can = (f: PDFFont, s: string) => {
    try {
      f.encodeText(s);
      return true;
    } catch {
      return false;
    }
  };
  /** Writes text. Letters the built-in PDF font does not have, such as Hindi or Polish ones, are drawn as a small picture. */
  async function write(p: PDFPage, s: string, x: number, at: number, size = 10, font = plain, c = ink, right = false, room = 400) {
    if (can(font, s)) {
      while (font.widthOfTextAtSize(s, size) > room && s.length > 2) s = `${s.replace(/…$/, "").slice(0, -1)}…`;
      p.drawText(s, { x: right ? x - font.widthOfTextAtSize(s, size) : x, y: at, size, font, color: c });
      return;
    }
    const k = 4,
      g = document.createElement("canvas").getContext("2d")!,
      style = `${font === bold ? 650 : 400} ${size * k}px Onest, system-ui, sans-serif`;
    g.font = style;
    g.canvas.width = Math.ceil(Math.min(room * k, g.measureText(s).width)) + 4;
    g.canvas.height = size * k * 1.6;
    g.font = style;
    g.fillStyle = `rgb(${[c.red, c.green, c.blue].map((v) => v * 255).join(" ")})`;
    g.fillText(s, 0, size * k * 1.15);
    const im = await doc.embedPng(g.canvas.toDataURL("image/png")),
      [w, h] = [g.canvas.width / k, g.canvas.height / k];
    p.drawImage(im, { x: right ? x - w : x, y: at - size * 0.45, width: w, height: h });
  }
  const need = (h: number) => {
    if (y - h < M + 14) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };

  await write(page, "Shelf count", M, (y -= 18), 20, bold, pine);
  await write(page, when.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" }), W - M, y, 10, plain, soft, true);
  const jpg = await doc.embedJpg(photo.toDataURL("image/jpeg", 0.86)),
    s = Math.min((W - 2 * M) / jpg.width, 330 / jpg.height);
  y -= 16 + jpg.height * s;
  page.drawImage(jpg, { x: M, y, width: jpg.width * s, height: jpg.height * s });
  await write(page, "Visible items only. Rows deep were typed by hand. Dashed dots still need a check.", M, (y -= 16), 9, plain, soft);

  async function table(title: string, head: string[], widths: number[], lines: string[][], mark = -1) {
    need(70);
    await write(page, title, M, (y -= 30), 14, bold, pine);
    const xs = widths.map((_, i) => M + widths.slice(0, i + 1).reduce((a, b) => a + b));
    const row = async (cells: string[], font: PDFFont, c = ink) => {
      for (const [i, t] of cells.entries())
        if (t) await write(page, t, i ? xs[i]! : M, y, 10, font, i === mark && t === "Low" ? red : c, i > 0, widths[i]! - 8);
    };
    y -= 20;
    await row(head, plain, soft);
    for (const l of lines) {
      need(18);
      page.drawLine({ start: { x: M, y: y - 5 }, end: { x: W - M, y: y - 5 }, thickness: 0.6, color: line });
      y -= 18;
      await row(l, l[0] === "Total" ? bold : plain);
    }
  }
  const num = (v: number | null) => (v === null ? "" : String(v));
  await table("Counts", ["Item", "Visible", "Rows deep", "Total", "Low at", "Status", "To check"], [195, 50, 60, 48, 48, 50, 56], all.map((r) => [r.title, num(r.seen), num(r.group.deep), num(r.total), num(r.group.low), r.low ? "Low" : r.group.low === null ? "" : "OK", r.check ? num(r.check) : ""]), 5);
  const list = reorder(all),
    priced = list.some((r) => r.cost !== null);
  if (list.length) {
    const lines = list.map((r) => [r.title, num(r.total), num(r.order), r.group.price === null ? "" : cash(coin, r.group.price), r.cost === null ? "" : cash(coin, r.cost)]);
    if (priced) lines.push(["Total", "", "", "", cash(coin, cost(list))]);
    await table("Reorder list", ["Item", "Have", "Order", "Price each", "Cost"], [235, 60, 60, 76, 76], lines);
  }
  const pages = doc.getPages();
  for (const [i, p] of pages.entries()) await write(p, `Made with Shelfdots on this device. Page ${i + 1} of ${pages.length}`, M, 26, 8, plain, soft);
  return doc.save();
}
