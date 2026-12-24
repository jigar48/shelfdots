# How items are counted in the test

These rules were written before any test photo was marked and before the app was run on any of them.

## What is an item

One item is one thing a worker would pick up and count as one: a bottle, box, bag, can, jar, tube, mug, shoe box.

| Case | Rule |
|---|---|
| Several units wrapped together and sold as one (a six-pack) | 1 item |
| A pair of shoes shown as a pair | 1 item. A shoe shown on its own is also 1 item |
| Units on show behind the glass of a vending machine | Items |
| An open tray or display box with separate items in it | Count the items you can tell apart, not the tray. If none can be told apart, the box is 1 item |
| Items in a stack | Every one you can tell apart |
| Items behind the front row | Count each one that passes the "one third" rule below |
| Books, magazines and records | Items, one for each spine or cover |
| Items on a counter, table, fridge or hook as stock | Items, the same as on a shelf |

## Half-hidden items

**Count an item when you can see about one third of it or more** (one third of its area as it would look with nothing in front). It does not matter if another item, a shelf edge or the edge of the photo hides the rest. When less than a third can be seen, it is not counted. An item that shows only its end or narrow side, such as a stacked box, is judged by that side: it counts when a third of that side can be seen.

## Not items

Price tags, signs, posters, shelf edges, empty trays, crates and baskets, the shelf itself, machines, lamps, plants and decoration, people and what they wear or carry, reflections, and printed pictures of products.

## Areas left out

Sometimes a part of a photo cannot be counted fairly by anyone, such as an unsharp shelf far behind, or a heap. That area is marked "left out". Nothing in it counts for or against the app. It is used as little as possible, and the size of these areas is reported.

## Groups

Items belong to one group when they are the same product: same shape, same size, same design and same color. Another flavor, color or size is another group. Labels that can be read and name different contents also make different groups, even on the same kind of jar. The same product turned around is the same group. When the photo is not sharp enough to tell, looks decide.

## Photos with no shelf, and empty shelves

The right answer is 0 items.

## Marking and checking

1. One checker marks every item with a box and a group.
2. A second checker, who did not make the marks, goes through every photo again, corrects what is wrong, and writes down the count found before the correction.
3. The answers are saved in the repo before the first full run.
4. The sealed photos are chosen by a random draw. Whoever builds the app does not open them.

## How the app is scored

- An item is **found** when a mark's box and the item's box overlap by at least 40% (shared area divided by total area). Each mark and each item can be used once, best overlap first.
- An item with no mark is **missed**. A mark with no item is **invented**, also when it is a second mark on the same item.
- The **count error** of a photo is the difference between the app's count and the true count, without the sign. A photo is **exactly right** when the difference is 0.
- **Grouping mistakes:** every app group is matched to the true group it shares most items with, each true group once. Found items outside that match are grouping mistakes.
- **Marked "please check":** the share of invented marks, and of grouping mistakes, that the app itself had marked as unsure.
- When the app asks for a better photo, that is reported, and its marks still count in the score.
