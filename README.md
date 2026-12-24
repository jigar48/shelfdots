# Shelfdots

[![Test and publish](https://github.com/jigar48/shelfdots/actions/workflows/site.yml/badge.svg)](https://github.com/jigar48/shelfdots/actions/workflows/site.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-12382b)](LICENSE)

Built by **Jigar Prajapati** | [Portfolio](https://jigar48.github.io/automatewithjigar) | [LinkedIn](https://www.linkedin.com/in/buildaiwith-jigar-prajapati/)

**Take a photo. Know your stock.** Shelfdots puts a numbered dot on every item it sees on a shelf, counts the ones that look the same, and lists what is running low. The AI runs on your own device, so the photo never leaves it.

### [Try it: jigar48.github.io/shelfdots](https://jigar48.github.io/shelfdots/)

[![Dots appear on a cafe shelf, one count lights up its three items, and a missed tin is added by hand](docs/demo.gif)](docs/shelfdots-demo.mp4)

**[Watch the full demo (72 seconds, with music)](docs/shelfdots-demo.mp4).** The app is recorded at real speed; the preview above is sped up.

## What it does

1. **Finds and groups.** AI marks the items and puts the ones that look alike together.
2. **Shows its work.** Tap a count and the exact items behind it light up. Unsure ones get a dashed "please check" dot.
3. **Lets you fix it.** Tap a missed item to add it, tap a dot to remove or move it. Counts change at once.
4. **Makes the list.** Name a group, set "low at" and "fill up to", and save the reorder list as a PDF or CSV.

It counts **visible items only**. It never guesses what stands behind; you type how many rows deep the shelf is. It never guesses a brand or product name either. All counts, low-stock checks and totals are plain code, not AI.

## Measured results

**It found 1,300 of 1,550 items (84%)** in 71 real photos it had never seen. It missed 250 and **invented 153**. This is the first and only run on this set ([every photo](reports/sealed.md)).

Plainly: this is a good first count to correct, not a finished stock count. The total was exactly right in 20 of 71 photos, and 11 of those 20 had nothing to count. Grouping is the weakest part.

| Kind of photo | Photos | Items | Found | Missed | Invented | In the wrong group | Average count error | Exactly right |
|---|---|---|---|---|---|---|---|---|
| Tidy shelves | 9 | 112 | 86 (77%) | 26 | 2 | 41 (48%) | 2.9 | 4 of 9 |
| Crowded shelves | 7 | 323 | 315 (98%) | 8 | 19 | 106 (34%) | 3.9 | 1 of 7 |
| Similar products | 8 | 158 | 143 (91%) | 15 | 22 | 49 (34%) | 1.9 | 2 of 8 |
| Partly hidden items | 8 | 150 | 124 (83%) | 26 | 4 | 26 (21%) | 2.8 | 1 of 8 |
| Bad light | 6 | 187 | 164 (88%) | 23 | 20 | 46 (28%) | 4.8 | 1 of 6 |
| Blur | 5 | 103 | 58 (56%) | 45 | 9 | 25 (43%) | 7.6 | 0 of 5 |
| Odd angles | 8 | 216 | 132 (61%) | 84 | 15 | 44 (33%) | 9.1 | 0 of 8 |
| Small items | 7 | 301 | 278 (92%) | 23 | 43 | 53 (19%) | 5.1 | 0 of 7 |
| Empty shelves | 6 | 0 | nothing to find | 0 | 0 | 0 | 0.0 | 6 of 6 |
| No shelf in the photo | 7 | 0 | nothing to find | 0 | 19 | 0 | 2.7 | 5 of 7 |
| **All** | **71** | **1,550** | **1,300 (84%)** | **250** | **153** | **390 (30%)** | **4.0** | **20 of 71** |

| | |
|---|---|
| Invented marks the app itself had marked "please check" | 112 of 153 (73%) |
| Grouping mistakes it had marked "please check" | 138 of 390 (35%) |
| Marks that asked for a check, in all | 467 of 1,453 (32%) |
| Photos where it asked for a better photo | 7 of 71, of which 3 of the 5 blurred ones |
| Time per photo | 0.7 seconds in the middle, 6.5 at most, on a 4-core server processor |

**On photos I could see while building, it did better.** That gap is the reason to keep a sealed set:

| Photos | Used for | Found | Invented | In the wrong group | Average count error |
|---|---|---|---|---|---|
| 39 "build" photos, 949 items | choosing the settings | 831 (88%) | 57 | 224 (27%) | 3.2 |
| 27 "check" photos, 646 items | a look for a drop, before the sealed run | 566 (88%) | 58 | 120 (21%) | 3.1 |
| **71 sealed photos, 1,550 items** | **one run, at the end** | **1,300 (84%)** | **153** | **390 (30%)** | **4.0** |

### How the test was made

- **Rules first.** What counts as an item, and what to do with half-hidden ones, was written down before marking ([rules](bench/RULES.md)). In short: count it when about a third or more can be seen.
- **Real photos.** 137 photos from Open Images, each from a different photographer. No computer-made pictures are in any test set.
- **Marked by AI assistants, not by people.** One marked every item. Another, who had not made those marks, counted again and then corrected them. On the sealed photos the two counts were the same in 44 of 71, and 0.85 items apart on average, so the answers carry some error of their own. Every [second count](bench/second-check.json) is in the repo.
- **Sealed.** The answers were saved before the app ran on any sealed photo. The app was frozen, then [the one run](reports/sealed.json) was made.
- **Changed after the run:** a bug that blocked typing in the name and number boxes, and the browser's spell-check, which is now off. Neither touches the finding, grouping or counting.
- **Weak spots of the test:** only five blurred photos, many bottles, small photos (at most 1,024 pixels wide), and I built both the app and the test.

## Comparing ways to find items

Tried on the open photos before choosing. Every method got its best limit on the 39 build photos. The score weighs missed and invented items equally; 1.00 is perfect.

| Way | License | Build: found / invented | Score | Check: found / invented | Score | Seconds per photo |
|---|---|---|---|---|---|---|
| D-FINE small, everyday objects (COCO) | Apache-2.0 | 561 / 256 | 0.64 | 497 / 193 | 0.74 | 0.25 |
| D-FINE small, more kinds of objects (Objects365) | Apache-2.0, unclear photo terms | 664 / 272 | 0.71 | 555 / 244 | 0.77 | 0.25 |
| OWLv2 base, finds things from words | Apache-2.0 | 752 / 204 | 0.79 | 478 / 120 | 0.77 | 5.5 |
| **D-FINE small, taught on shelves (used here)** | Apache-2.0 | **825 / 54** | **0.90** | **565 / 52** | **0.90** | 0.25, more with a closer look |

The ready-made ones each saw a photo once, on a server processor. The one used here looks closer when items are small.

**Left out because of their terms:** YOLO models (AGPL or GPL), the SKU-110K shelf photos and everything taught on them (research only), and other shelf sets that forbid commercial use.

**Teaching.** I taught the finder and the grouping model further on [Polish shelf photos](https://huggingface.co/datasets/shelfwise-by-form/SKUs_on_shelves_PL) (CC BY 4.0), 420 photos without goods, and 900 computer-made shelves with stacks, signs and empty places. The computer-made ones were for teaching only. The scripts are in [`train`](train).

## Privacy

| Rule | How it is kept |
|---|---|
| Nothing is sent | No server, account or tracking. The site serves its own AI models, and the page tells the browser to block every other site |
| It is tested | A test sends all browser traffic through a recorder and fails if any request goes to another site or carries data ([`e2e/run.mjs`](e2e/run.mjs)). It runs on every change |
| It caught something | With spell-check on, Chromium fetched a dictionary from a Google address when someone typed a name. Spell-check is now off, and the test covers it |
| No location data | Saved files hold only the picture itself. A test puts a location in a photo and looks for it in the PDF and CSV |
| Nothing is kept | The photo is gone when you close the page. Save the PDF or CSV to keep a count |

GitHub hosts the page, so like any web host it can see that your browser loaded it. It never sees your photo.

## How it works

```mermaid
flowchart LR
  A[Photo] --> B[Light and sharpness check]
  A --> C[AI marks the items]
  C --> D{Small items?}
  D -- yes --> E[Closer look, part by part]
  D -- no --> F
  E --> F[AI describes each item in numbers]
  F --> G[Plain code groups the ones that look alike]
  G --> H[You check, fix and name]
  H --> I[Plain code: counts, low stock, reorder list]
  I --> J[PDF and CSV]
```

After the first visit the site stays on your device and works without internet. The first visit downloads about 65 MB.

**Stack:** TypeScript, Vite, ONNX Runtime Web, pdf-lib, a web worker and a service worker. No framework, API key or paid service.

## Limits to know about

- **Check every count.** About one item in six is missed, and about one dot in ten is not an item.
- **Groups need the most help.** It splits one product into several groups, or joins products that differ only in the label. Use "Same as" to join and "Move to" to fix one item.
- **Stand straight in front of the shelf, close by.** Odd angles and blur gave the worst results.
- **It can see items where there are none.** In photos without a shelf it invented 19.
- **It can't look behind the front row.** The total is only as good as the number of rows you type.
- **Not tested:** a real phone, Safari and Firefox. I tested Chromium on a computer, and at phone size with touch.

## Run it yourself

You need Node 22.

```bash
git clone https://github.com/jigar48/shelfdots.git
cd shelfdots
npm install
npm run dev
```

Run the checks:

```bash
npm test                                  # counting, grouping, stock and scoring rules
npm run build && npm run test:browser     # privacy, fixing, saving, keyboard, phone and offline
node e2e/live.mjs                         # a short check of the published site
```

Repeat a measurement, or make the video:

```bash
node bench/run.mjs check
node video/make.mjs
```

| Folder | Contents |
|---|---|
| `src` | The app. `src/find` holds the AI steps and the grouping, `src/stock.ts` the sums |
| `test`, `e2e` | Unit tests and browser tests |
| `bench` | Test photos, answers, rules and scoring |
| `reports` | The results, photo by photo |
| `train` | How the two models were taught |
| `video` | Video recorder, cards and music |

## Credits

| | Made by | License |
|---|---|---|
| Finder, changed from [D-FINE](https://github.com/Peterande/D-FINE) small | the D-FINE authors | Apache-2.0 |
| Grouping model, changed from [MobileNetV4 small](https://huggingface.co/timm/mobilenetv4_conv_small.e1200_r224_in1k) | Ross Wightman (timm) | Apache-2.0 |
| Teaching photos, [SKUs on shelves PL](https://huggingface.co/datasets/shelfwise-by-form/SKUs_on_shelves_PL) | Form, co-financed by the European Funds | CC BY 4.0 |
| Photos without goods, and all test and sample photos | Flickr photographers, through [Open Images V7](https://storage.googleapis.com/openimages/web/index.html) | CC BY 2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | Microsoft | MIT |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | Andrew Dillon | MIT |
| Onest font | [Fontsource](https://fontsource.org) package | SIL OFL 1.1 |

Every photographer is named in [`bench/CREDITS.md`](bench/CREDITS.md). The four samples in the app:

| Photo | By | License | Changed |
|---|---|---|---|
| [أرفف وألوان](https://www.flickr.com/photos/serdal/14356133831) | Abdulla Al Muhairi | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | cropped |
| [343/365 - Game of Thrones](https://www.flickr.com/photos/loimere/5497627644) | Derek Hatfield | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | cropped |
| [Ritz and Oreos](https://www.flickr.com/photos/dno1967b/5396056808) | Daniel Oines | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | cropped |
| [Shop-local-Anchorage_6391](https://www.flickr.com/photos/anchoragedowntownpartnership/4269199829) | Anchorage Downtown Partnership | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | cropped |

The base models were first taught by their authors on COCO and ImageNet photos, which are not included here. Product names and logos in the photos belong to their owners, who have no link to this project. Names, stock levels and prices in the demo are invented.

The music is original, composed by [`video/music.py`](video/music.py).

## Contact

Built by Jigar Prajapati. For questions or work, get in touch:

- Portfolio: [jigar48.github.io/automatewithjigar](https://jigar48.github.io/automatewithjigar)
- LinkedIn: [buildaiwith-jigar-prajapati](https://www.linkedin.com/in/buildaiwith-jigar-prajapati/)

## License

[MIT](LICENSE) for the code. Models, fonts and photos keep their own licenses, listed above, with the texts in [`public/licenses`](public/licenses).
