import { test, expect } from "@playwright/test";
import { initial, register } from "../src/model.js";
import { dial, progress, tickTimes } from "../src/spin.js";

const button = (p, name) => p.getByRole("button", { name, exact: true });
const state = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("kkc-raffle");
        req.onsuccess = () => {
          const db = req.result,
            r = db.transaction("event").objectStore("event").get(1);
          r.onsuccess = () => {
            resolve(r.result);
            db.close();
          };
        };
      }),
  );
async function setup(p, n, count, auto, duplicates = false) {
  await p.goto("/");
  await p.getByRole("link", { name: "Settings" }).click();
  const data = initial();
  register(
    data,
    Array.from({ length: n }, (_, i) =>
      duplicates ? (i % 2 ? "Alice Lee" : "ALICE  LEE") : "Member " + i,
    ),
  );
  if (duplicates) {
    data.settings.fullscreen = true;
    data.settings.exclude = false;
  }
  p.once("dialog", (d) => d.accept());
  await p.locator('input[accept=".json"]').setInputFiles({
    name: "event.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await expect(p.getByText("Event data updated.")).toBeVisible();
  await p.getByRole("link", { name: "Wheel of Names" }).click();
  await p.getByLabel("Number of winners").fill(String(count));
  await expect(p.getByLabel("Automatically spin again")).not.toBeChecked();
  if (auto) {
    const checkbox = p.getByLabel("Automatically spin again");
    await checkbox.click();
    await expect(checkbox).toBeChecked();
  }
  await expect(p.getByText(/duration/i)).toHaveCount(0);
  await expect
    .poll(async () => Number((await state(p)).wheel.count))
    .toBe(count);
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}
test("Shuffle synchronizes both offline previews and keeps the shuffled order at launch", async ({
  page: p,
  context,
}) => {
  await setup(p, 5, 1, false);
  const popup = p.waitForEvent("popup");
  await button(p, "Open presentation").click();
  const screen = await popup;
  await expect(screen.locator(".standby h1")).toHaveText("Wheel of Names");
  await context.setOffline(true);
  const disc = (view) =>
    view.locator(".wheel-disc canvas").evaluate((c) => c.toDataURL());
  const initialWheel = await disc(p);
  const initialScreen = await disc(screen);
  const labels = () => p.locator(".wheel-roster label").allTextContents();
  const original = await labels();
  await button(p, "Shuffle").click();
  await expect(p.getByText("Wheel shuffled.")).toBeVisible();
  const shuffled = await labels();
  expect(shuffled).not.toEqual(original);
  expect([...shuffled].sort()).toEqual([...original].sort());
  expect((await disc(p)) !== initialWheel).toBe(true);
  await expect
    .poll(async () => (await disc(screen)) !== initialScreen)
    .toBe(true);
  await p.reload();
  await expect.poll(labels).toEqual(shuffled);
  const order = (await state(p)).wheel.displayOrder;
  await button(p, "Spin").click();
  await expect(p.locator(".wheel-setup.spinning")).toBeVisible();
  expect(dial((await state(p)).active).entries.map((p) => p.id)).toEqual(order);
  await expect(button(p, "Shuffle")).toBeDisabled();
  await screen.close();
});
test("Offline wheel recovers on both screens and requires another click on Spin before the second reveal", async ({
  page: p,
  context,
}) => {
  await context.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.cues = [];
    AudioBufferSourceNode.prototype.start = function (at, ...args) {
      window.cues.push({
        at,
        duration: this.buffer.duration,
        wall: Date.now(),
        angle: document.querySelector(".spin-target canvas")?.style.transform,
      });
      return start.call(this, at, ...args);
    };
  });
  await setup(p, 16, 2, false);
  const popup = p.waitForEvent("popup");
  await button(p, "Open presentation").click();
  const screen = await popup;
  await expect(screen.locator(".standby h1")).toHaveText("Wheel of Names");
  await p.getByRole("link", { name: "Duck Race" }).click();
  await expect(screen.locator(".standby h1")).toHaveText("Duck Race");
  await p.getByLabel("Race title").fill("Keep me");
  await p.getByRole("link", { name: "Wheel of Names" }).click();
  await expect(screen.locator(".standby h1")).toHaveText("Wheel of Names");
  await context.setOffline(true);
  await button(p, "Spin").click();
  await expect(button(p, "Spin")).toBeDisabled();
  await expect(screen.locator(".spinning")).toBeVisible();
  await expect(
    screen.locator(".controls, .spin-panel button, [role=timer]"),
  ).toHaveCount(0);
  await expect(p.locator("nav")).toBeVisible();
  await expect(p.locator(".wheel-setup.spinning")).toBeVisible();
  await expect(p.locator("[role=timer],.live,.lens")).toHaveCount(0);
  const a = (await state(p)).active;
  await expect
    .poll(() => p.evaluate(() => window.cues.length))
    .toBeGreaterThan(10);
  const cues = await p.evaluate(() => window.cues);
  const launch = cues.find((c) => c.duration === 0.88);
  expect(launch).toBeTruthy();
  const ticks = cues.filter((c) => Math.abs(c.duration - 0.043) < 0.001);
  // The end cue is only created after a stopped frame, never at launch.
  expect(cues.some((c) => Math.abs(c.duration - 0.69) < 0.001)).toBe(false);
  const times = tickTimes(dial(a));
  expect(ticks.length).toBe(times.length);
  ticks.forEach((c, i) =>
    expect(c.at - ticks[0].at).toBeCloseTo((times[i] - times[0]) / 1000, 3),
  );
  await p.reload();
  await expect(p.locator(".wheel-setup.spinning")).toBeVisible();
  expect((await state(p)).active.order).toEqual(a.order);
  await p.locator("main h1").click();
  for (const view of [p, screen]) {
    await expect(view.locator(".callout strong")).toHaveText(a.order[0].name, {
      timeout: 14000,
    });
    const slot = await view.locator(".wheel-disc canvas").evaluate((c) => {
      const m = new DOMMatrix(getComputedStyle(c).transform);
      return (
        (16 - Math.round((16 * Math.atan2(m.b, m.a)) / (Math.PI * 2))) % 16
      );
    });
    expect(dial(a).entries[slot].id).toBe(a.order[0].id);
  }
  const chimes = () =>
    p.evaluate(() =>
      window.cues.filter((c) => Math.abs(c.duration - 0.69) < 0.001),
    );
  await expect.poll(async () => (await chimes()).length).toBe(1);
  const [chime] = await chimes();
  expect(chime.wall - a.started).toBeGreaterThanOrEqual(8000);
  expect(parseFloat(chime.angle.slice(7))).toBeCloseTo(dial(a).turns, 4);
  await p.reload();
  await expect(p.locator(".spin-reveal button")).toHaveText([
    "Close",
    "Remove",
  ]);
  await button(p, "Remove").click();
  for (const view of [p, screen]) {
    await expect(view.locator(".wheel-disc canvas")).toHaveAttribute(
      "aria-label",
      "15 wheel entries",
    );
    await expect(view.locator("dialog.spin-reveal")).toHaveCount(0);
  }
  await expect(screen.locator(".spin-panel")).toHaveCount(0);
  await expect(p.locator(".wheel-roster input:checked")).toHaveCount(15);
  expect((await state(p)).people).toHaveLength(16);
  const roster = () => p.locator(".wheel-roster label").allTextContents();
  const disc = (view) =>
    view.locator(".wheel-disc canvas").evaluate((c) => c.toDataURL());
  for (let i = 0; i < 2; i++) {
    const previous = await roster();
    const before = await disc(screen);
    await button(p, "Shuffle").click();
    await expect.poll(roster).not.toEqual(previous);
    await expect.poll(async () => (await disc(screen)) !== before).toBe(true);
    expect((await state(p)).active.order).toEqual(a.order);
  }
  const shuffled = await roster();
  const preview = dial((await state(p)).active).entries;
  await p.reload();
  await expect.poll(roster).toEqual(shuffled);
  await button(p, "Spin").click();
  await expect(button(p, "Shuffle")).toBeDisabled();
  expect(dial((await state(p)).active).entries).toEqual(preview);
  await expect(screen.locator(".wheel-disc canvas")).toHaveAttribute(
    "aria-label",
    "15 wheel entries",
  );
  await expect(p.locator(".spin-summary li")).toHaveCount(2, {
    timeout: 17000,
  });
  await expect(screen.locator(".winner")).toHaveCount(2, { timeout: 8000 });
  await expect(screen.locator(".winner h2")).toHaveText(
    a.order.slice(0, 2).map((p) => p.name),
  );
  expect(await screen.evaluate(() => window.cues)).toEqual([]);
  const d = await state(p);
  await button(p, "Shuffle").click();
  await expect
    .poll(async () => (await state(p)).wheel.displayOrder?.length)
    .toBe(14);
  expect((await state(p)).history).toEqual(d.history);
  expect(d.history).toHaveLength(1);
  expect(d.history[0].game).toBe("wheel");
  expect(d.config.title).toBe("Keep me");
  await button(p, "Close").click();
  await p.getByRole("link", { name: "Duck Race" }).click();
  await expect(p.getByText("14 of 14 eligible ducks selected")).toBeVisible();
  await p
    .getByLabel("Previous winners")
    .selectOption("Exclude in the same game");
  await expect(p.getByText("16 of 16 eligible ducks selected")).toBeVisible();
  await p.getByRole("link", { name: "Winner History" }).click();
  await p
    .getByRole("combobox", { name: "Game", exact: true })
    .selectOption("Duck Race");
  await expect(p.getByText("No results to show")).toBeVisible();
  await p
    .getByRole("combobox", { name: "Game", exact: true })
    .selectOption("Wheel of Names");
  await expect(p.locator(".action.wrap")).toHaveCount(2);
  await screen.close();
});

test("The wheel and Ctrl+Enter lock one draw, keep the pointer on the right and show the full name offline", async ({
  page: p,
  context,
}) => {
  await p.addInitScript(() => {
    const wall = Date.now.bind(Date);
    Date.now = () => window.instant ?? wall();
  });
  await setup(p, 5, 1, false);
  await context.setOffline(true);
  await expect(p.locator(".wheel-roster input")).toHaveCount(5);
  const firstEntry = p.locator(".wheel-roster input").first();
  await firstEntry.click();
  await expect(firstEntry).not.toBeChecked();
  await expect(p.locator(".spin-target canvas")).toHaveAttribute(
    "aria-label",
    "4 wheel entries",
  );
  await p.evaluate(() => (window.instant = Date.now()));
  await p.locator(".spin-target").click();
  await expect(p.locator(".spinning")).toBeVisible();
  const first = (await state(p)).active;
  await p.keyboard.press("Control+Enter");
  expect((await state(p)).active.id).toBe(first.id);
  const ticks = tickTimes(dial(first), 0);
  const stamp = (ms) =>
    p.evaluate((t) => (window.instant = t), first.started + ms);
  const pointer = p.locator(".pointer");
  const fixed = await pointer.boundingBox();
  const canvas = p.locator(".spin-target canvas");
  for (const ms of [
    200,
    650,
    1500,
    4000,
    Math.ceil(ticks.at(-1)) + 5,
    7900,
    7999,
  ]) {
    await stamp(ms);
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(await pointer.boundingBox()).toEqual(fixed);
    await expect(pointer).toHaveCSS("transform", "none");
    await expect(pointer).toHaveCSS("animation-name", "none");
    const angle = await canvas.evaluate((c) =>
      parseFloat(c.style.transform.slice(7)),
    );
    expect(angle).toBeCloseTo(dial(first).turns * progress(ms), 4);
    await expect(p.locator(".spin-reveal")).toHaveCount(0);
  }
  await stamp(8000);
  await expect(
    p.getByRole("heading", { name: "We Have a Winner!" }),
  ).toBeVisible();
  const box = await p.locator(".wheel-disc").boundingBox();
  const pin = await p.locator(".pointer").boundingBox();
  expect(pin).toEqual(fixed);
  expect(box.width).toBeCloseTo(box.height, 0);
  expect(pin.x).toBeGreaterThan(box.x + 0.9 * box.width);
  expect(pin.y + pin.height / 2).toBeCloseTo(box.y + box.height / 2, 0);
  await expect(p.locator("#winning-name")).toHaveText(first.order[0].name);
  await stamp(11500);
  await expect.poll(async () => (await state(p)).history.length).toBe(1);
  await p.reload();
  await expect(p.locator("#winning-name")).toHaveText(first.order[0].name);
  await button(p, "Remove").click();
  await expect(p.locator(".wheel-disc canvas")).toHaveAttribute(
    "aria-label",
    "3 wheel entries",
  );
  await expect(p.locator(".spin-reveal")).toHaveCount(0);
  expect((await state(p)).history).toHaveLength(1);
  await expect(p.locator(".spin-target")).toBeVisible();
  await p.keyboard.press("Control+Enter");
  await expect(p.locator(".spinning")).toBeVisible();
  expect((await state(p)).active.id).not.toBe(first.id);
});
test("Presented organizer stays in setup and offers duplicate removal only for matching entries", async ({
  page: p,
}, info) => {
  await p.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => window.instant ?? now();
  });
  await setup(p, 57, 1, false, true);
  const popup = p.waitForEvent("popup");
  await button(p, "Open presentation").click();
  const screen = await popup;
  await expect(screen.locator(".standby")).toBeVisible();
  await expect(p.getByText("Fullscreen on start")).toHaveCount(0);
  for (const [action, remaining] of [
    ["Close", 57],
    ["Remove", 56],
    ["Remove all instances", 0],
  ]) {
    await button(p, "Spin").click();
    await expect(p.locator(".wheel-setup.spinning")).toBeVisible();
    await expect(p.locator(".wheel-roster input").first()).toBeDisabled();
    await expect(screen.locator(".turntable")).toBeVisible();
    expect(await p.evaluate(() => !!document.fullscreenElement)).toBe(false);
    const spin = (await state(p)).active;
    await p.evaluate((t) => (window.instant = t), spin.started + 4150);
    await expect(p.locator(".lens")).toHaveCount(0);
    await expect(screen.locator(".lens")).toHaveCount(0);
    if (action === "Close")
      await p.screenshot({ path: info.outputPath("controls.png") });
    await p.evaluate((t) => (window.instant = t), spin.started + 8050);
    await expect(p.locator(".spin-reveal button")).toHaveText([
      "Close",
      "Remove",
      "Remove all instances",
    ]);
    await expect(screen.locator(".callout strong")).toHaveText(
      spin.order[0].name,
    );
    await expect(screen.locator(".spin-reveal button")).toHaveCount(0);
    if (action === "Close")
      await p.screenshot({ path: info.outputPath("dialog.png") });
    await button(p, action).click();
    await expect(p.locator(".spin-reveal")).toHaveCount(0);
    await expect(p.locator(".wheel-roster input:checked")).toHaveCount(
      remaining,
    );
    await expect(screen.locator(".standby canvas")).toHaveAttribute(
      "aria-label",
      remaining ? remaining + " wheel entries" : "Christmas wheel",
    );
  }
  await expect(button(p, "Spin")).toBeDisabled();
  const db = await state(p);
  expect(db.people).toHaveLength(57);
  expect(db.history).toHaveLength(3);
  await button(p, "Select all").click();
  await expect(button(p, "Spin")).toBeEnabled();
  await screen.close();
});
for (const count of [1, 3])
  test(
    "Automatic wheel with 500 participants and " + count + " winner(s)",
    async ({ page: p }) => {
      await p.addInitScript(() => {
        const now = Date.now.bind(Date);
        window.offset = Number(sessionStorage.getItem("testOffset") || 0);
        Date.now = () => now() + (window.offset || 0);
      });
      await setup(p, 500, count, true);
      await button(p, "Spin").click();
      await expect(p.locator(".spinning")).toBeVisible();
      const locked = (await state(p)).active;
      for (let i = 0; i < count; i++) {
        await expect(p.locator(".spin-target canvas")).toHaveAttribute(
          "aria-label",
          500 - i + " wheel entries",
        );
        await p.evaluate(() => (window.offset = (window.offset || 0) + 8100));
        await expect(p.locator(".callout strong")).toHaveText(
          locked.order[i].name,
        );
        await expect(p.locator(".lens")).toHaveCount(0);
        await expect(p.locator(".spin-summary li")).toHaveCount(i + 1);
        await p.evaluate(() => (window.offset += 3100));
      }
      await expect(p.locator(".spin-summary li")).toHaveCount(count);
      await expect(p.locator(".spin-summary button")).toHaveText("Close");
      await expect.poll(async () => (await state(p)).history.length).toBe(1);
      await p.evaluate(() =>
        sessionStorage.setItem("testOffset", String(window.offset)),
      );
      await p.reload();
      await expect(p.locator(".spin-summary li")).toHaveCount(count);
      await expect(p.locator(".spin-summary button")).toHaveText("Close");
      await expect.poll(async () => (await state(p)).history.length).toBe(1);
    },
  );
