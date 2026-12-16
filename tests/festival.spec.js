import { test, expect } from "@playwright/test";

test("The Christmas loading screen is visible before startup and clears when ready", async ({
  page,
}) => {
  let resume;
  const pending = new Promise((resolve) => (resume = resolve));
  await page.route("**/*.js", async (route) => {
    await pending;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "commit" });
  const loading = page.getByRole("status").filter({ hasText: "Loading…" });
  try {
    const logo = loading.getByRole("img", { name: "KKC Christmas Party" });
    await expect(logo).toHaveAttribute("src", "/kkcchristmaslogo.png?v=4");
    await logo.evaluate((img) => img.decode());
    for (const [width, height, artwork] of [
      [390, 844, "fiesta-mobile.webp"],
      [1280, 720, "fiesta.webp"],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(loading).toHaveCSS("background-image", new RegExp(artwork));
      const box = await logo.boundingBox();
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1);
      // The visible mark is just above the vertical midpoint of the PNG.
      expect(Math.abs(box.y + box.height * 0.49 - height / 2)).toBeLessThan(1);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(
        0,
      );
    }
  } finally {
    resume();
  }
  await expect(page.locator(".event-banner")).toBeVisible();
  await expect(loading).toBeHidden();
});

test("The fiesta background stays below the header while scrolling the wheel", async ({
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
    const corners = await page.locator(".festival-frame").boundingBox();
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
  const poster = page.getByRole("img", { name: /Pascua de Navidad/ });
  await expect(poster).toBeVisible();
  await poster.evaluate((img) => img.decode());
  await expect(page.locator(".event-banner .twinkles")).toBeHidden();
  await expect(page.getByText("KKC Worship Hall")).toBeVisible();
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
      if (route === "dashboard") {
        await expect(poster).toBeVisible();
        await expect(poster).toHaveAttribute("src", "/pascua.webp");
        const banner = await poster.boundingBox();
        expect(Math.abs(banner.width / banner.height - 3)).toBeLessThan(0.06);
      } else {
        await expect(page.locator(".event-banner, .event-poster")).toHaveCount(
          0,
        );
        await expect(
          page.getByRole("heading", { level: 1, name: label, exact: true }),
        ).toBeVisible();
      }
      await expect(page.getByText("KKC Worship Hall")).toBeVisible();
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
