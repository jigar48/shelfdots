/** All settings of the method. They were chosen on practice photos only, see the README. */
export const SET = {
  /** The model looks at a square of this many pixels. */
  view: 640,
  /** A find this sure gets a mark. Below `sure` it is marked "please check". Below `keep` it is only a hint for hand-placed marks. */
  keep: 0.4,
  sure: 0.6,
  hint: 0.15,
  /** Two boxes that overlap more than this are one item. */
  same: 0.6,
  inside: 0.85,
  /** Look closer when items are smaller than this many pixels in the model's view. */
  close: 48,
  /** Groups: how alike two items must be, and how clear the choice must be. */
  alike: 0.875,
  clear: 0.04,
  crop: 96,
};
