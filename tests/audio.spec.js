import { test, expect } from "@playwright/test";
import { crossing } from "../src/motion";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const sounds = (p) => p.evaluate(() => window.events);
const errors = new WeakMap();
test.beforeEach(async ({ context, page }) => {
  const list = [];
  errors.set(page, list);
  context.on("weberror", (e) => list.push(e.error().message));
  await context.addInitScript(() => {
    // Observe real scheduled sources and measure PCM downstream of the limiter.
    window.events = [];
    window.peak = 0;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (
        dest === this.context.destination &&
        this instanceof DynamicsCompressorNode
      ) {
        const meter = this.context.createAnalyser(),
          data = new Float32Array(meter.fftSize);
        connect.call(this, meter);
        setInterval(() => {
          meter.getFloatTimeDomainData(data);
          window.peak = Math.max(window.peak, ...data);
        }, 30);
      }
      return connect.call(this, dest, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at, ...args) {
      const event = {
        duration: Math.round(this.buffer.duration * 100) / 100,
        at,
        offset: args[0],
      };
      window.events.push(event);
      this.addEventListener("ended", () => (event.ended = true));
      return start.call(this, at, ...args);
    };
  });
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));

test("offline demo schedules each finish, transition and reveal on one output", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  expect(await sounds(p)).toEqual([]);
  const popup = p.waitForEvent("popup");
  await button(p, "Present").click();
  const screen = await popup;
  await expect(screen.locator(".standby")).toBeVisible();
  await button(p, "Demo Race").click();
  await expect(p.locator(".countdown")).toBeVisible();
  await expect.poll(() => p.evaluate(() => window.peak)).toBeGreaterThan(0.001);
  const events = await sounds(p);
  const matching = (length) => events.filter((e) => e.duration === length);
  expect(matching(0.29)).toHaveLength(3);
  const go = matching(0.83)[0].at;
  expect(matching(32)[0].at).toBeCloseTo(go, 2);
  expect(matching(8)[0].at).toBeCloseTo(go, 2);
  expect(matching(10)[0].at - go).toBeCloseTo(5, 2);
  expect(matching(0.16)).toHaveLength(10);
  matching(0.16).forEach((e, i) => expect(e.at - go).toBeCloseTo(5 + i, 2));
  expect(matching(3.24)).toHaveLength(1);
  expect(matching(3.24)[0].at - go).toBeCloseTo(12, 2);
  expect(matching(0.69)).toHaveLength(3);
  matching(0.69).forEach((e, i) =>
    expect(e.at - go).toBeCloseTo(crossing({ count: 3, duration: 15 }, i), 2),
  );
  expect(matching(3.4)).toHaveLength(1);
  expect(matching(3.4)[0].at - go).toBeCloseTo(15.36, 2);
  await screen.keyboard.press("m");
  await screen.keyboard.press("Space");
  await p.waitForTimeout(200);
  await expect(button(p, "Pause")).toBeVisible();
  await expect(button(p, "Mute")).toBeVisible();
  await p.keyboard.press("m");
  await expect(button(p, "Unmute")).toBeVisible();
  await p.waitForTimeout(300);
  await p.evaluate(() => (window.peak = 0));
  await p.waitForTimeout(700);
  expect(await p.evaluate(() => window.peak)).toBeLessThan(0.0001);
  await p.keyboard.press("m");
  await expect.poll(() => p.evaluate(() => window.peak)).toBeGreaterThan(0.001);
  await expect(screen.locator(".winner")).toHaveCount(3, { timeout: 26000 });
  await expect(p.locator(".winner")).toHaveCount(3);
  await button(p, "Levels").click();
  await p.getByRole("slider", { name: "Background music level" }).fill("21");
  await expect(p.getByText("Background music · 21%")).toBeVisible();
  await p.getByRole("slider", { name: "Sound effects level" }).fill("43");
  await expect(p.getByText("Sound effects · 43%")).toBeVisible();
  await button(p, "Done").click();
  const played = await sounds(p);
  expect(played.some((e) => e.duration === 0.79)).toBe(true);
  expect(played.filter((e) => e.duration === 0.69 && e.ended)).toHaveLength(3);
  expect(played.filter((e) => e.duration === 3.4)).toHaveLength(1);
  await button(p, "Reveal one by one").click();
  await expect(screen.locator(".winner")).toHaveCount(1);
  await button(p, "Reveal next").click();
  await expect(screen.locator(".winner")).toHaveCount(2);
  const reveal = await sounds(p);
  const rolls = reveal.filter((e) => e.duration === 1.19);
  const claps = reveal.filter((e) => e.duration === 3.5);
  expect(rolls).toHaveLength(3);
  expect(claps).toHaveLength(3);
  rolls.forEach((e, i) => expect(claps[i].at - e.at).toBeCloseTo(1.15, 1));
  expect(await sounds(screen)).toEqual([]);
});
test("custom recordings, previews, local retention, reset and portable backup", async ({
  page: p,
  context,
}) => {
  await p.goto("/#settings");
  await expect(p.getByText("Ready for offline use")).toBeVisible();
  await context.setOffline(true);
  const group = p.getByRole("group", { name: "Winner chime" });
  async function choose(file, action) {
    const chooser = p.waitForEvent("filechooser");
    await button(group, action).click();
    await (await chooser).setFiles(file);
  }
  await choose("tests/fixtures/tick.mp3", "Upload");
  await expect(group).toContainText("tick.mp3");
  await choose("public/audio/whistle.wav", "Replace");
  await expect(group).toContainText("whistle.wav");
  await choose("tests/fixtures/bells.ogg", "Replace");
  await expect(group).toContainText("bells.ogg");
  await choose(
    {
      name: "broken.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from("invalid"),
    },
    "Replace",
  );
  await expect(p.getByRole("status")).toContainText("Cannot play");
  await p.reload();
  await expect(group).toContainText("bells.ogg");
  await button(p, "Preview Winner chime").click();
  await expect.poll(() => p.evaluate(() => window.peak)).toBeGreaterThan(0.001);
  expect((await sounds(p))[0].duration).toBeCloseTo(0.69, 1);
  await button(p, "Mute Winner chime").click();
  await expect(button(p, "Preview Winner chime")).toBeDisabled();
  await button(p, "Unmute Winner chime").click();
  await button(p, "Preview Christmas instrumental").click();
  await expect(button(p, "Stop Christmas instrumental")).toBeVisible();
  await button(p, "Preview Final 10 seconds").click();
  await expect(button(p, "Preview Christmas instrumental")).toBeVisible();
  await button(p, "Stop Final 10 seconds").click();
  await expect
    .poll(async () => (await sounds(p)).every((e) => e.ended))
    .toBe(true);
  const pending = p.waitForEvent("download");
  await button(p, "Download backup").click();
  const file = await (await pending).path();
  await button(p, "Reset Winner chime").click();
  await expect(group).toContainText("Built-in");
  p.on("dialog", (dlg) => dlg.accept());
  await p.locator('input[accept=".json"]').setInputFiles(file);
  await expect(group).toContainText("bells.ogg");
  await button(p, "Reset all sounds").click();
  await expect(group).toContainText("Built-in");
  await expect(button(p, "Reset all sounds")).toBeDisabled();
});
test("pausing stops every voice and resume anchors the loop to race time", async ({
  page: p,
}) => {
  await p.goto("/");
  await button(p, "Demo Race").click();
  await expect(p.locator(".countdown")).toHaveCount(0, { timeout: 7000 });
  await expect.poll(async () => (await sounds(p)).length).toBeGreaterThan(8);
  await p.waitForTimeout(4000);
  await button(p, "Pause").click();
  await expect
    .poll(async () => (await sounds(p)).every((e) => e.ended))
    .toBe(true);
  await button(p, "Resume").click();
  await expect
    .poll(async () => (await sounds(p)).filter((e) => e.duration === 8).length)
    .toBe(2);
  const events = await sounds(p);
  expect(events.filter((e) => e.duration === 8)[1].offset).toBeGreaterThan(0.5);
  expect(events.filter((e) => e.duration === 0.29)).toHaveLength(3);
});
