/** Left, top, width and height, in pixels of the photo. */
export type Box = [x: number, y: number, w: number, h: number];

/** One thing the AI or the person marked. `look` is a short list of numbers that says what it looks like. */
export interface Item {
  id: number;
  box: Box;
  group: number;
  sure: number;
  check: "" | "item" | "group";
  by: "ai" | "hand";
  look?: Float32Array;
}

export interface Group {
  id: number;
  color: number;
  name: string;
  /** How many rows deep the shelf is. Typed by the person, never guessed. */
  deep: number;
  low: number | null;
  full: number | null;
  price: number | null;
}

export type Trouble = "blurred" | "dark" | "crowded" | "bright";

/** What the AI hands back for one photo. */
export interface Found {
  items: { box: Box; sure: number; group: number; check: Item["check"]; look: Float32Array }[];
  /** Weak finds that are not shown. They give a hand-placed mark its size. */
  spare: Box[];
  trouble: Trouble | null;
  seconds: number;
}

export type ToWorker =
  | { do: "load"; base: string }
  | { do: "find"; job: number; photo: ImageBitmap }
  | { do: "look"; job: number; id: number; box: Box };
export type FromWorker =
  | { is: "loading"; done: number; all: number }
  | { is: "ready" }
  | { is: "found"; job: number; found: Found }
  | { is: "look"; job: number; id: number; look: Float32Array }
  | { is: "trouble"; where: "load" | "photo"; message: string };
