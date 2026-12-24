# LinkedIn post

Attach `shelfdots-demo.mp4`, with `thumbnail.png` as the cover. The numbers come from `reports/sealed.md`.

---

My stock-counting AI invented 153 items that were not there.

I know, because I tested it on photos it had never seen.

I built Shelfdots, a free tool for shops, cafes and small warehouses. Take a photo of a shelf. It puts a numbered dot on every item, counts the ones that look the same, and lists what is running low.

The test: one run on 71 real photos I had kept aside. AI assistants marked the right answers first, in two rounds.

→ 1,300 of 1,550 items found (84%)
→ 250 missed
→ 153 invented
→ exactly right in only 20 of 71 photos

So it is a fast first count, not a finished one. That shaped the whole design:

→ tap a number and the exact items behind it light up
→ unsure items say "please check"
→ add, remove or move an item with a tap
→ it counts visible items only and never guesses what is behind
→ plain code does the sums, not AI

The AI runs on your own device. No server, no account, no upload. After the first visit it works offline.

The comparison, the test photos and every mistake are public.

Try it: https://jigar48.github.io/shelfdots/
Code and results: https://github.com/jigar48/shelfdots

If you count something by hand every week, I'd be glad to hear about it.

#AI #ComputerVision #SmallBusiness #TypeScript #OpenSource
