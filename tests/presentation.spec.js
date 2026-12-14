import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const fullscreen = (page) => page.evaluate(() => !!document.fullscreenElement);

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
