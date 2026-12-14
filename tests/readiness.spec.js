import { test, expect } from "@playwright/test";
import { initial } from "../src/model.js";
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const open = (page, name) =>
  page.getByRole("link", { name, exact: true }).click();

test("Offline readiness detects missing assets and repairs them on reconnect", async ({
  page,
  context,
}) => {
  await page.goto("/#settings");
  await expect(page.getByText("Ready for offline use")).toBeVisible();
  await open(page, "Dashboard");
  expect(
    await page.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.startsWith("kkc-"));
      return (await caches.open(name)).delete("/audio/chime.wav");
    }),
  ).toBe(true);
  await context.setOffline(true);
  await open(page, "Settings");
  await expect(page.getByText(/Offline cache incomplete/)).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Ready for offline use")).toBeVisible();
  await context.setOffline(true);
  expect(
    await page.evaluate(async () => (await fetch("/audio/chime.wav")).ok),
  ).toBe(true);
});

test("Repeated offline draws release animation loops and retain one result each", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const errors = [];
  context.on("weberror", (e) => errors.push(e.error().message));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type())) errors.push(msg.text());
  });
  await page.addInitScript(() => {
    const wall = Date.now.bind(Date);
    Date.now = () => wall() + (window.jump || 0);
    const raf = requestAnimationFrame.bind(window),
      cancel = cancelAnimationFrame.bind(window);
    const requests = new Set();
    window.requestAnimationFrame = (fn) => {
      const id = raf((t) => {
        requests.delete(id);
        fn(t);
      });
      requests.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      requests.delete(id);
      cancel(id);
    };
    window.pendingFrames = () => requests.size;
  });
  const cdp = await context.newCDPSession(page);
  await page.goto("/#participants");
  await add(page, 50);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  for (let i = 0; i < 12; i++) {
    const wheel = i % 2 === 0;
    await open(page, wheel ? "Wheel of Names" : "Duck Race");
    await btn(page, wheel ? "Spin" : "Start Race").click();
    await expect(
      page.locator(wheel ? ".wheel-setup.spinning" : ".river canvas"),
    ).toBeVisible();
    await page.evaluate(() => (window.jump = (window.jump || 0) + 40000));
    if (wheel) {
      await btn(page, "Close").click();
    } else {
      await expect(page.locator(".celebration")).toBeVisible();
      await page.evaluate(() => (window.jump += 3000));
      await btn(page, "Dashboard").click();
    }
    await open(page, "Winner History");
    await expect(page.locator(".history-record")).toHaveCount(i + 1);
    await expect
      .poll(() => page.evaluate(() => window.pendingFrames()))
      .toBe(0);
    if ([3, 7, 11].includes(i)) {
      // Compare a constant surface. Each additional history card deliberately
      // has two more buttons and changes the live DOM and listener counts.
      await open(page, "Dashboard");
      await expect(btn(page, "Demo Race")).toBeVisible();
      await page.waitForTimeout(300);
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize } = await cdp.send("Runtime.getHeapUsage");
      console.log(
        i + 1,
        "draws, JS heap bytes after GC",
        usedSize,
        await cdp.send("Memory.getDOMCounters"),
      );
    }
  }
  expect(errors).toEqual([]);
});
async function add(page, n) {
  await btn(page, "Add Participants").click();
  await page
    .locator("textarea")
    .fill(Array.from({ length: n }, (_, i) => "Guest " + (i + 1)).join("\n"));
  await btn(page, "Add names").click();
  await expect(
    page.getByText(n + " registered", { exact: true }),
  ).toBeVisible();
}
test("Paging, sorting, bulk actions, invalid CSV, draft recovery and offline reopen", async ({
  context,
  page,
}) => {
  const errors = [];
  context.on("weberror", (e) => errors.push(e.error().message));
  await page.goto("/#participants");
  await add(page, 200);
  await btn(page, "Next").click();
  await expect(page.locator("tbody tr").first()).toContainText("Guest 51");
  await page
    .getByLabel("Select all matching participants across pages")
    .check();
  await btn(page, "disable").click();
  await expect(page.getByText("Excluded", { exact: true })).toHaveCount(50);
  await page.locator("th button").click();
  await expect(page.locator("tbody tr").first()).toContainText("Guest 1");
  await page.getByRole("searchbox").fill("Guest 200");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await btn(page, "Enable").click();
  await expect(page.getByText("Eligible", { exact: true })).toBeVisible();
  await btn(page, "Add Participants").click();
  await page.locator("textarea").fill("Pending Guest");
  const popup = page.waitForEvent("dialog");
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "names.html",
    mimeType: "text/html",
    buffer: Buffer.from("hello"),
  });
  expect((await popup).message()).toContain("CSV");
  await page.keyboard.press("Escape");
  await open(page, "Settings");
  await expect(page.getByText("Ready for offline use")).toBeVisible();
  await open(page, "Participants");
  await expect(page.locator("textarea")).toHaveValue("Pending Guest");
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("textarea")).toHaveValue("Pending Guest");
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("/#race");
  await expect(
    reopened.getByText("1 of 1 eligible ducks selected"),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("Offline organizer and reopened projector keep one locked spin, even without BroadcastChannel", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    delete window.BroadcastChannel;
    const now = Date.now.bind(Date);
    Date.now = () => now() + (window.advance || 0);
  });
  await page.goto("/#participants");
  await add(page, 25);
  await open(page, "Wheel of Names");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  const projector = async () => {
    const popup = page.waitForEvent("popup");
    await btn(page, "Open presentation").click();
    return popup;
  };
  let view = await projector();
  await expect(view.locator(".standby")).toBeVisible();
  await view.keyboard.press("Space");
  await view.keyboard.press("Control+Enter");
  await expect(btn(page, "Spin")).toBeEnabled();
  await btn(page, "Spin").dblclick();
  await expect(view.locator(".standby")).toHaveCount(0);
  await view.close();
  view = await projector();
  await view.setViewportSize({ width: 3840, height: 2160 });
  await expect(view.locator(".turntable canvas")).toHaveAttribute(
    "aria-label",
    "25 wheel entries",
  );
  await page.bringToFront();
  await page.evaluate(() => (window.advance = 8300));
  await expect(page.locator("#winning-name")).toBeVisible();
  await expect(view.locator("#winning-name")).toHaveText(
    await page.locator("#winning-name").textContent(),
  );
  await btn(page, "Close").click();
  await open(page, "Winner History");
  await expect(page.locator(".history-record")).toHaveCount(1);
  await view.close();
});

test("A failed multi-key restore leaves event and recording intact", async ({
  page,
}) => {
  await page.goto("/#participants");
  await add(page, 5);
  await open(page, "Settings");
  await page.getByLabel("Upload recording").waitFor({ state: "attached" });
  const group = page.getByRole("group", { name: "Winner chime" });
  const chooser = page.waitForEvent("filechooser");
  await btn(group, "Upload").click();
  await (await chooser).setFiles("tests/fixtures/tick.mp3");
  await expect(group).toContainText("tick.mp3");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 1)
        throw new DOMException("Simulated full storage", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  page.once("dialog", (d) => d.accept("RESET"));
  await btn(page, "Reset all data").click();
  await expect(page.getByRole("status")).toContainText("Storage is full");
  await page.reload();
  await expect(group).toContainText("tick.mp3");
  const download = page.waitForEvent("download");
  await btn(page, "Download backup").click();
  const file = await download;
  expect(await file.failure()).toBeNull();
  await open(page, "Participants");
  await expect(page.locator("tbody tr")).toHaveCount(5);
});

test("Backups verify pictures and can recover long recordings from older versions", async ({
  page,
}) => {
  await page.goto("/#participants");
  await add(page, 5);
  await open(page, "Settings");
  const input = page.locator('input[accept=".json"]');
  const restore = (data) =>
    input.setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  const bad = initial();
  bad.settings.logo = "data:image/png;base64,QUJD";
  await restore(bad);
  await expect(page.getByRole("status")).toContainText("Invalid KKC backup");
  await open(page, "Participants");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await open(page, "Settings");
  // 301 seconds of mono 8-bit PCM. No external files or real event data.
  const length = 301 * 8000;
  const wav = Buffer.alloc(length + 44, 128);
  wav.write("RIFF");
  wav.writeUInt32LE(length + 36, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(length, 40);
  const legacy = initial();
  legacy.sounds.christmas = {
    id: "local",
    name: "old-song.wav",
    duration: 301,
    muted: false,
  };
  legacy.audioFiles = {
    christmas: "data:audio/wav;base64," + wav.toString("base64"),
  };
  page.once("dialog", (dialog) => dialog.accept());
  await restore(legacy);
  await expect(page.getByText("Event data updated.")).toBeVisible({
    timeout: 12000,
  });
  await page.reload();
  await expect(
    page.getByRole("group", { name: "Christmas instrumental" }),
  ).toContainText("old-song.wav");
});
