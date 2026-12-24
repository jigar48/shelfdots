// What happens in the video, on the cafe shelf sample. Every caption is checked against what the app really shows.
// Names, stock levels and prices are invented.
export const STORY = {
  sample: 0,
  async play({ p, say, sleep, glide, click, type, marks, check, at, now }) {
    const ticket = (n) => p.locator(".ticket").nth(n),
      seen = async (n) => Number(await ticket(n).locator(".count span").innerText()),
      all = await marks(),
      board = async (x, y) => {
        const r = await p.locator("#board svg").boundingBox();
        return [r.x + (r.width * x) / 480, r.y + (r.height * y) / 515];
      };
    await say(`${all.length} items, each with a numbered dot. The same color means the same group`);
    await sleep(3400);

    const three = await seen(0);
    check(three === 3, "the first group no longer has 3 items");
    await click(ticket(0).locator(".count"));
    await say("Tap a count to see exactly which items it counted");
    await sleep(3000);
    await click(ticket(0).locator(".count"));
    await sleep(500);

    // The slim tin at the bottom left has no dot.
    const [tx, ty] = [14, 442];
    check(!all.some((m) => tx > m.box[0] && tx < m.box[0] + m.box[2] && ty > m.box[1] && ty < m.box[1] + m.box[3]), "the tin has a mark already");
    await say("It missed a tin at the left edge. Tap it to add it");
    await glide(...(await board(tx, ty)), 34);
    await sleep(900);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForFunction((n) => document.querySelectorAll(".mark").length === n, all.length + 1);
    await sleep(1500);
    await say("Then move it to the right group. Counts change at once");
    await glide(...(await board(20, 400)));
    const steel = all.find((m) => m.box[1] > 360 && m.box[0] > 25 && m.box[0] < 40);
    check(steel && all.filter((m) => m.group === steel.group).length === 1, "the steel tin is not alone in its group");
    await click(p.locator("#move"));
    await p.keyboard.press("Escape");
    await p.locator("#move").selectOption(String(steel.group));
    check((await marks()).filter((m) => m.group === steel.group).length === 2, "the tin did not move");
    await sleep(1900);
    at.fixed = now();

    // The striped cans are marked twice: once on each half. All of those dots are dashed.
    const half = all.filter((m) => m.box[1] > 90 && m.box[1] < 115 && m.box[0] > 340).sort((a, b) => a.box[0] - b.box[0]);
    check(half.length === 4 && half.every((m) => m.check), "the striped cans look different now");
    await say("Dashed means “please check”. Two cans got two dots each: remove the extras");
    await sleep(1300);
    for (const m of [half[1], half[3]]) {
      await click(p.locator(`.mark[data-id="${m.id}"] text`));
      await sleep(450);
      await click(p.locator("#menu .danger"));
      await sleep(600);
    }
    const left = (await marks()).length;
    check(left === all.length - 1, "the dots do not add up");
    await sleep(700);

    await say("Name a group, and say when it is low. Hidden stock is never guessed");
    await type(ticket(0).locator(".name"), "Sports bottle");
    await type(ticket(0).locator(".deep"), "2");
    await type(ticket(0).locator(".lowat"), "8");
    await type(ticket(0).locator(".full"), "24");
    await p.keyboard.press("Enter");
    await sleep(700);
    await type(ticket(1).locator(".name"), "Cocoa tin");
    await type(ticket(1).locator(".lowat"), "4");
    await type(ticket(1).locator(".full"), "12");
    await p.keyboard.press("Enter");
    const sum = await ticket(0).locator(".total").innerText();
    check(sum === "3 × 2 = 6", `the total is ${sum}`);
    await say("3 visible, 2 rows deep: 6 bottles. That is low");
    await sleep(2300);

    await click(p.locator("#to-list"));
    await sleep(1100);
    const need = await p.locator("#list .need").allInnerTexts();
    check(need.join() === "18,10", `the list says ${need}`);
    await say("The reorder list is ready: 18 bottles and 10 tins");
    await sleep(900);
    await type(p.locator("#list input").nth(0), "6.50");
    await p.keyboard.press("Enter");
    await type(p.locator("#list input").nth(1), "9");
    await p.keyboard.press("Enter");
    await sleep(1500);
    await Promise.all([p.waitForEvent("download"), click(p.locator("#pdf"))]);
    await Promise.all([p.waitForEvent("download"), click(p.locator("#csv"))]);
    await say("Saved as a PDF and a CSV file. Now, what left this computer?");
    await sleep(2300);
  },
};
