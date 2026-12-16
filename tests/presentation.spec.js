import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const fullscreen = (page) => page.evaluate(() => !!document.fullscreenElement);

test("Dashboard presents the full event poster offline and restores it after game previews", async ({
  page,
  context,
}) => {
  await page.goto("/#dashboard");
  await expect(page.locator(".event-banner img")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  const logo = "/kkcchristmaslogo.png?v=4";
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", logo);
  await expect(page.locator(".crest img")).toHaveAttribute("src", logo);
  await expect(page.locator(".hub img")).toHaveAttribute("src", logo);
  const popup = page.waitForEvent("popup");
  await button(page, "Present").click();
  const view = await popup;
  const poster = view.locator(".celebration-poster");
  await expect(poster).toBeVisible();
  await expect(poster.locator(".poster-logo")).toHaveAttribute("src", logo);
  await poster.locator(".poster-logo").evaluate((img) => img.decode());
  await poster
    .getByAltText("Pascua de Navidad")
    .evaluate((img) => img.decode());
  await expect(poster.locator("time")).toHaveAttribute(
    "datetime",
    "2026-12-20",
  );
  await expect(poster.getByText("KKC Worship Hall")).toBeVisible();
  await expect(poster.getByText("Luke 2:10–11")).toBeVisible();
  await expect(
    poster.getByRole("img", { name: /KKC Christmas Celebration 2026/ }),
  ).toBeVisible();
  await expect(view.locator(".event-banner, header, footer")).toHaveCount(0);
  await expect(view.getByText(/kickoff|september/i)).toHaveCount(0);
  await expect(page.locator(".event-banner")).toBeVisible();

  for (const game of ["Duck Race", "Wheel of Names"]) {
    await page.getByRole("link", { name: game, exact: true }).click();
    await expect(view.locator(".standby h1")).toHaveText(game);
    await expect(page).toHaveTitle("KKC Christmas Party");
    await expect(view).toHaveTitle("KKC Christmas Party");
    await expect(poster).toHaveCount(0);
    await expect(
      view.locator(".race-intro img, .raceTitle img"),
    ).toHaveAttribute("src", logo);
    if (game === "Wheel of Names") {
      await expect(view.locator(".hub img")).toHaveAttribute("src", logo);
    }
  }
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(poster).toBeVisible();
  await button(page, "Open Presentation").click();
  await expect(poster).toBeVisible();
  expect(context.pages()).toHaveLength(2);
});

// Only alter the disposable browser context used by this test.
async function openProjector(page, route, setting) {
  await page.goto("/#" + route);
  const cdp = await page.context().newCDPSession(page);
  const { targetInfo } = await cdp.send("Target.getTargetInfo");
  await cdp.send("Browser.setPermission", {
    browserContextId: targetInfo.browserContextId,
    origin: new URL(page.url()).origin,
    permission: { name: "fullscreen", allowWithoutGesture: true },
    setting,
  });
  // Locator checks can activate the popup in Playwright. Keep the app's
  // permission check on the same path as opening it without a gesture.
  await page.context().addInitScript(() => {
    Object.defineProperty(navigator, "userActivation", {
      value: { isActive: false },
    });
  });
  const popup = page.waitForEvent("popup");
  await button(page, "Open presentation").click();
  const view = await popup;
  await expect(view.locator(".standby")).toBeVisible();
  return view;
}

test("Present enters fullscreen on the projector only and respects manual exit", async ({
  page,
}) => {
  const view = await openProjector(page, "wheel", "granted");
  await expect.poll(() => fullscreen(view)).toBe(true);
  expect(await fullscreen(page)).toBe(false);
  await view.keyboard.press("f");
  await expect.poll(() => fullscreen(view)).toBe(false);
  await view.mouse.click(20, 20);
  expect(await fullscreen(view)).toBe(false);
  await button(page, "Present").click();
  await expect.poll(() => fullscreen(view)).toBe(true);
  expect(page.context().pages()).toHaveLength(2);
  expect(await fullscreen(page)).toBe(false);
});

test("When automatic fullscreen is denied one click on the presentation enters fullscreen", async ({
  page,
}) => {
  const view = await openProjector(page, "race", "denied");
  await expect(view.getByText("Click anywhere for fullscreen")).toBeVisible();
  await view.mouse.click(20, 20);
  await expect.poll(() => fullscreen(view)).toBe(true);
  await expect(view.getByText("Click anywhere for fullscreen")).toHaveCount(0);
  expect(await fullscreen(page)).toBe(false);
  await button(view, "Toggle fullscreen").click();
  await expect.poll(() => fullscreen(view)).toBe(false);
});
