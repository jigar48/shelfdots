/** All settings of the method. They were chosen on practice photos only, see the README. */
export const SET = {
  /** The model looks at a square of this many pixels. */
  view: 640,
  /** A find this sure gets a mark. Below `sure` it is marked "please check". Below `keep` it is only a hint for hand-placed marks. */
  keep: 0.5,
  sure: 0.62,
  hint: 0.15,
  /** Two boxes that overlap more than this are one item. */
  same: 0.6,
  inside: 0.85,
  /** Look closer when items are smaller than this many pixels in the model's view. */
  close: 34,
  /** Groups: how alike two items must be, and how clear the choice must be. */
  alike: 0.62,
  clear: 0.05,
  crop: 96,
};
