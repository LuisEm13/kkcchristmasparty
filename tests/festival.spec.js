import { test, expect } from "@playwright/test";

test("Christmas header stays attached to the corners while scrolling the wheel", async ({
  page,
}) => {
  await page.goto("/#wheel");
  await expect(page.locator("main h1")).toHaveText("Wheel of Names");
  for (const width of [1920, 900, 390]) {
    await page.setViewportSize({ width, height: 640 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(80);
    const header = await page.locator("header").boundingBox();
    const corners = await page.locator(".boughs:not(.lower)").boundingBox();
    expect(header.y).toBe(0);
    expect(corners.y).toBe(header.height - 2);
  }
  await page.getByRole("button", { name: "Navigation" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.locator("main h1")).toHaveText("Settings");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("Organizer screens fit phone, tablet and desktop with reduced motion offline", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Race" }).waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await document.fonts.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".hero .snow")).toBeHidden();
  await expect(page.locator("nav a")).toHaveCount(6);
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [821, 700],
    [1060, 768],
    [1191, 780],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [route, label] of Object.entries({
      dashboard: "KKC Christmas Party",
      wheel: "Wheel of Names",
      race: "Duck Race",
      participants: "Participants",
      history: "Winner History",
      settings: "Settings",
    })) {
      await page.goto("/#" + route);
      await expect(page.locator("main h1")).toHaveText(label);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, route + " at " + width).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(
        0,
      );
    }
  }
  await page.setViewportSize({ width: 375, height: 740 });
  await page.getByRole("button", { name: "Navigation" }).click();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.locator("nav")).toBeHidden();
  await page.getByRole("button", { name: "Demo Race", exact: true }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(page.locator(".leader")).toHaveCount(6);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
