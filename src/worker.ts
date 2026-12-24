// The AI runs here, away from the page, so the page never freezes. A photo comes in; marked items go out.
import * as ort from "onnxruntime-web/wasm";
import { finder } from "./find/find.ts";
import type { FromWorker, ToWorker } from "./types.ts";

const say = (m: FromWorker, move: Transferable[] = []) => postMessage(m, { transfer: move });
let ai: ReturnType<typeof finder>,
  photo: ImageBitmap | null = null;

async function load(base: string) {
  const files = ["find.onnx", "look.onnx"],
    sizes: Record<string, number> = await (await fetch(`${base}models/sizes.json`)).json(),
    all = files.reduce((n, f) => n + (sizes[f] ?? 0), 0);
  let done = 0,
    told = 0;
  const get = async (path: string): Promise<Uint8Array> => {
    const r = await fetch(base + path);
    if (!r.ok || !r.body) throw new Error(`Could not get ${path}`);
    const pieces: Uint8Array[] = [];
    for (let reader = r.body.getReader(), next = await reader.read(); !next.done; next = await reader.read()) {
      pieces.push(next.value);
      done += next.value.length;
      if (done - told > 3e5) say({ is: "loading", done: (told = done), all });
    }
    return new Uint8Array(await new Blob(pieces as BlobPart[]).arrayBuffer());
  };
  ort.env.wasm.wasmPaths = `${base}engine/`;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, navigator.hardwareConcurrency || 1)) : 1;
  const [find, look] = await Promise.all(files.map((f) => get(`models/${f}`))),
    open = (m: Uint8Array) => ort.InferenceSession.create(m, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  ai = finder(ort, await open(find!), await open(look!));
  say({ is: "ready" });
}

let queue: Promise<void> = Promise.resolve();
onmessage = ({ data: m }: MessageEvent<ToWorker>) => {
  queue = queue
    .then(async () => {
      if (m.do === "load") await load(m.base);
      else if (m.do === "find") {
        photo?.close();
        photo = m.photo;
        say({ is: "found", job: m.job, found: await ai.find(photo) });
      } else if (photo) say({ is: "look", job: m.job, id: m.id, look: (await ai.looks(photo, [m.box]))[0]! });
    })
    .catch((e: unknown) => say({ is: "trouble", where: m.do === "load" ? "load" : "photo", message: String(e) }));
};
