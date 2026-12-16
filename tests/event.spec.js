import { test, expect } from "@playwright/test";
import { pausedEvent } from "./legacy.js";
import { readFile } from "node:fs/promises";
const state = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open("kkc-raffle");
        open.onsuccess = () => {
          const db = open.result,
            req = db.transaction("event").objectStore("event").get(1);
          req.onsuccess = () => {
            resolve(req.result);
            db.close();
          };
        };
      }),
  );

test("Migrate a paused draw, finish offline and restore an older backup", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  await expect(
    p.getByRole("button", { name: "Manage Participants" }),
  ).toBeVisible();
  const old = pausedEvent();
  await p.evaluate(async (data) => {
    await navigator.serviceWorker.ready;
    await new Promise((resolve, reject) => {
      const req = indexedDB.open("kkc-raffle");
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("event", "readwrite");
        tx.objectStore("event").put(data, 1);
        tx.objectStore("event").put(new Blob(["sample"]), "sound:tick");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, old);
  await context.setOffline(true);
  await p.reload();
  await expect(p.getByText("Paused")).toBeVisible();
  const d = await state(p);
  expect(d.version).toBe(3);
  expect(d.active.order).toEqual(old.active.order);
  expect(d.history).toHaveLength(3);
  expect(JSON.stringify(d)).not.toMatch(/prize|claim|Hamper/i);
  expect(
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("kkc-raffle");
          req.onsuccess = () => {
            const db = req.result,
              r = db
                .transaction("event")
                .objectStore("event")
                .get("sound:tick");
            r.onsuccess = () => {
              resolve(r.result.size);
              db.close();
            };
          };
        }),
    ),
  ).toBe(6);
  await btn(p, "Resume").click();
  await expect(p.locator(".winner h2")).toHaveText("Holly", { timeout: 10000 });
  expect((await state(p)).history[0].number).toBe(4);
  await btn(p, "Dashboard").click();
  await p.getByRole("link", { name: "Settings" }).click();
  old.active = null;
  p.once("dialog", (dialog) => dialog.accept());
  await p.locator('input[accept=".json"]').setInputFiles({
    name: "event.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(old)),
  });
  await expect(p.getByText("Event data updated.")).toBeVisible();
  expect((await state(p)).history).toHaveLength(3);
  await p.getByRole("link", { name: "History" }).click();
  const download = p.waitForEvent("download");
  await btn(p, "Export CSV").click();
  const csv = await readFile(await (await download).path(), "utf8");
  const lines = csv.trim().split("\r\n");
  expect(lines).toHaveLength(3);
  expect(lines[0]).toBe(
    '"Draw number","Draw title","Game","Date and time","Participants","Duration (seconds)","Winners","Place","Winner"',
  );
  expect(lines[1]).toContain('"Round 3"');
  expect(lines[2]).toContain('"Holly"');
  expect(csv).not.toMatch(/claim|prize|Hamper|Round 2/i);
  await p.getByRole("link", { name: "Duck Race", exact: true }).click();
  await expect(p.getByText("2 of 2 eligible ducks selected")).toBeVisible();
  await expect(p.getByLabel("Race title")).toHaveValue("");
  await expect(btn(p, "Start Race")).toBeEnabled();
  await p.getByLabel("Previous winners").selectOption("Allow repeat winners");
  await expect(p.getByText("3 of 3 eligible ducks selected")).toBeVisible();
  await btn(p, "Start Race").click();
  await expect(p.locator(".countdown")).toBeVisible();
  expect((await state(p)).active.order).toHaveLength(3);
});
const btn = (p, name) => p.getByRole("button", { name, exact: true });
async function configure(p, total, count, seconds) {
  await p.goto("/");
  await btn(p, "Manage Participants").click();
  await btn(p, "Add Participants").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "people.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "ID,Name\n" +
        Array.from({ length: total }, (_, i) => i + ",Duck " + i).join("\n"),
    ),
  });
  await expect(p.locator("textarea")).toHaveValue(/Duck 0/);
  await btn(p, "Add names").click();
  await expect(
    p.getByText(total + " registered", { exact: true }),
  ).toBeVisible();
  await expect(p.locator("tbody tr")).toHaveCount(Math.min(50, total));
  await p.getByRole("link", { name: "Duck Race", exact: true }).click();
  await p.getByLabel("Race duration (seconds)").fill(String(seconds));
  await p.getByLabel("Number of winners").fill(String(count));
  await p.getByLabel("Race title").pressSequentially("Christmas Finals");
  await expect(p.getByLabel("Race title")).toHaveValue("Christmas Finals");
  await expect
    .poll(async () => Number((await state(p)).config.count ?? 1))
    .toBe(count);
}
test("offline refresh, projector, pause, results and void", async ({
  page: p,
  context,
}) => {
  await configure(p, 12, 3, 4);
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const popup = p.waitForEvent("popup");
  await btn(p, "Open presentation").click();
  const screen = await popup;
  await expect(screen.locator(".standby")).toBeVisible();
  await btn(p, "Start Race").click();
  await expect(screen.locator(".river")).toBeVisible();
  await p.keyboard.press("Space");
  await expect(screen.getByText("Paused")).toBeVisible();
  const locked = (await state(p)).active;
  for (const height of [720, 1080, 2160, 720]) {
    const width = (height * 16) / 9;
    await screen.setViewportSize({ width, height });
    await expect(screen.locator(".arena")).toHaveCSS("height", height + "px");
    await expect(screen.locator(".arena")).toHaveCSS("width", width + "px");
    await expect(screen.locator(".controls")).toHaveCount(0);
    await expect
      .poll(() => screen.locator("canvas").evaluate((el) => el.width))
      .toBeGreaterThan(width * 0.7);
  }
  p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  p.on("pageerror", (e) => console.log(e));
  await context.setOffline(true);
  await p.reload();
  await expect(p.getByText("Paused")).toBeVisible();
  expect((await state(p)).active.order).toEqual(locked.order);
  await btn(p, "Hide leaderboard").click();
  await expect(screen.locator("aside")).toHaveCount(0);
  await btn(p, "Resume").click();
  await expect(p.locator(".winner")).toHaveCount(3, { timeout: 12000 });
  await expect(screen.locator(".winner")).toHaveCount(3);
  for (const view of [p, screen]) {
    await expect(view.locator(".celebration")).toHaveCSS(
      "background-image",
      /\/navidad\/fiesta\.webp/,
    );
  }
  expect(await p.locator(".winner h2").allTextContents()).toEqual(
    locked.order.slice(0, 3).map((p) => p.name),
  );
  const d = await state(p);
  expect(d.history[0].winners).toEqual(
    locked.order.slice(0, 3).map(({ name }, i) => ({ place: i + 1, name })),
  );
  expect(d.history.length).toBe(1);
  await btn(p, "Reveal one by one").click();
  await expect(screen.locator(".winner")).toHaveCount(1);
  await btn(p, "Show all winners").click();
  await btn(p, "Dashboard").click();
  await btn(p, "Winner History").click();
  await expect(
    p.getByRole("heading", { name: "Draw 1 · Duck Race · Christmas Finals" }),
  ).toBeVisible();
  await expect(p.locator(".action.wrap")).toHaveCount(3);
  p.on("dialog", (dlg) =>
    dlg.accept(dlg.type() === "prompt" ? "Rehearsal" : undefined),
  );
  await btn(p, "Void draw").click();
  await expect(p.getByText(/Voided — Rehearsal/)).toBeVisible();
  expect((await state(p)).voids[1]).toBe("Rehearsal");
  await screen.close();
});
test("the timer, finish list and history agree across a skipped group of crossings", async ({
  page: p,
}, info) => {
  // Only the test clock advances. The real UI still creates and locks the race.
  await p.addInitScript(() => {
    // Capture atlas draws and labels on the live river without changing coordinates.
    const proto = CanvasRenderingContext2D.prototype;
    const fill = proto.fillText,
      save = proto.save;
    proto.save = function (...args) {
      if (this.canvas.isConnected && !this.depth) {
        window.labels = [];
        window.ducks = [];
      }
      this.depth = (this.depth || 0) + 1;
      return save.apply(this, args);
    };
    const drawImage = proto.drawImage;
    proto.drawImage = function (img, ...args) {
      if (
        this.canvas.isConnected &&
        args.length === 8 &&
        img instanceof HTMLCanvasElement
      ) {
        const [, , , , x, y, size] = args;
        window.ducks.push({
          beak: (x + size * 0.986) / this.canvas.clientWidth,
          depth: (y + size * 0.56) / this.canvas.clientHeight,
          size: size / this.canvas.clientHeight,
        });
      }
      return drawImage.call(this, img, ...args);
    };
    const restore = proto.restore;
    proto.restore = function (...args) {
      this.depth--;
      return restore.apply(this, args);
    };
    proto.fillText = function (label, ...args) {
      if (this.canvas.isConnected && label.startsWith("Duck "))
        window.labels.push(label);
      return fill.call(this, label, ...args);
    };
    const wall = Date.now.bind(Date);
    Date.now = () => window.sampleTime ?? wall();
  });
  await configure(p, 16, 10, 30);
  await p.getByText("Background music", { exact: true }).click();
  await p.getByText("Sound effects", { exact: true }).click();
  await btn(p, "Start Race").click();
  await expect(p.locator(".countdown")).toBeVisible();
  const race = (await state(p)).active;
  const sample = (ms) =>
    p.evaluate(
      (stamp) => (window.sampleTime = stamp),
      race.started + 3000 + ms,
    );
  const rows = p.locator(".finish-log li");
  await sample(0);
  await expect(p.getByText("GO!", { exact: true })).toBeVisible();
  await expect.poll(() => p.evaluate(() => window.ducks?.length)).toBe(16);
  const flock = await p.evaluate(() => window.ducks);
  expect(
    flock.every((d) => d.beak < 0.26 && d.beak > 0.1 && d.size > 0.12),
  ).toBe(true);
  const depths = flock.map((d) => d.depth);
  expect(depths).toEqual([...depths].sort((a, b) => a - b));
  expect(depths.at(-1) - depths[0]).toBeGreaterThan(0.24);
  await sample(27500);
  await expect(p.getByRole("timer")).toHaveText("0:02.5");
  await expect(p.getByText("Final stretch")).toBeVisible();
  await sample(29000);
  await expect(p.getByRole("timer")).toHaveText("0:01.0");
  await expect(rows).toHaveCount(0);
  await expect(p.getByText("Final sprint!")).toBeVisible();
  await expect.poll(() => p.evaluate(() => window.labels?.length)).toBe(16);
  expect(await p.evaluate(() => window.ducks.every((d) => d.beak < 0.9))).toBe(
    true,
  );
  await p.screenshot({ path: info.outputPath("sprint.png") });
  await sample(29485);
  await expect(rows).toHaveCount(1);
  await sample(29800);
  await expect(rows).toHaveCount(6);
  await expect(p.locator(".celebration")).toHaveCount(0);
  await sample(30000);
  await expect(rows).toHaveCount(10);
  expect(
    await p.evaluate(
      () => window.ducks.filter((d) => d.beak >= 0.9 - 1e-8).length,
    ),
  ).toBe(10);
  await expect(p.getByRole("timer")).toHaveText("0:00.0");
  const expected = race.order.slice(0, 10).map((p) => p.name);
  expect(await rows.locator("span").allTextContents()).toEqual(expected);
  await p.screenshot({ path: info.outputPath("finish.png") });
  await sample(31000);
  await expect(p.locator(".celebration")).toBeVisible();
  expect((await state(p)).history[0].winners.map((w) => w.name)).toEqual(
    expected,
  );
});
test("500 participants, live rendering and one winner", async ({ page: p }) => {
  await configure(p, 500, 1, 6);
  await btn(p, "Start Race").click();
  await expect(p.locator(".countdown")).toBeVisible();
  await expect(p.locator(".countdown")).toHaveCount(0, { timeout: 8500 });
  const fps = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const t = performance.now();
        let frames = 0;
        function count(now) {
          frames++;
          if (now - t < 2750) requestAnimationFrame(count);
          else resolve(Math.round((frames * 1000) / (now - t)));
        }
        requestAnimationFrame(count);
      }),
  );
  console.log("500 entrants, browser animation callbacks/sec", fps);
  expect(fps).toBeGreaterThan(8);
  await expect(p.locator(".winner")).toHaveCount(1, { timeout: 10000 });
  expect((await state(p)).history[0].winners).toHaveLength(1);
});
