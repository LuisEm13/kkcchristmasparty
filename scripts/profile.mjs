// Run against a production preview. Each measurement uses a fresh profile.
import { chromium } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const files = readdirSync("dist", {
  recursive: true,
  withFileTypes: true,
}).filter((f) => f.isFile());
const size = (pattern, gzip = false) =>
  files
    .filter((f) => pattern.test(f.name))
    .reduce((sum, f) => {
      const bytes = readFileSync(f.parentPath + "/" + f.name);
      return sum + (gzip ? gzipSync(bytes) : bytes).length;
    }, 0);
console.log({
  bytes: size(/./),
  js: size(/\.js$/),
  entryGzip: size(/^index-.*js$/, true),
  css: size(/\.css$/),
  audio: size(/\.(wav|flac)$/),
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const urls = [
    process.env.KKC_BASELINE,
    process.env.KKC_URL || "http://127.0.0.1:4173/",
  ].filter(Boolean);
  for (let run = 0; run < Number(process.argv[2] || 3); run++) {
    for (const url of run % 2 ? [...urls].reverse() : urls) {
      if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
        throw Error("Use local previews for performance checks.");
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Performance.enable");
      const metrics = async () =>
        Object.fromEntries(
          (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
            m.name,
            m.value,
          ]),
        );
      const goto = async (url) => {
        await page.goto(url);
        await page.locator("main h1").waitFor();
        return page.evaluate(() => performance.now());
      };
      const load = await goto(url);
      const startup = await metrics();
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await context.setOffline(true);
      await page.reload();
      await page.locator("main h1").waitFor();
      const offline = await page.evaluate(() => performance.now());
      await page.getByRole("button", { name: "Manage Participants" }).click();
      await page.getByRole("button", { name: "Add Participants" }).click();
      await page
        .locator("textarea")
        .fill(Array.from({ length: 500 }, (_, i) => "Member " + i).join("\n"));
      const roster = await page.evaluate(async () => {
        const start = performance.now();
        document.querySelector("button[type=submit]").click();
        while (!document.querySelector("tbody tr"))
          await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return performance.now() - start;
      });
      const nodes = (await metrics()).Nodes;
      const storage = await page.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open("kkc-raffle");
          req.onsuccess = () => resolve(req.result);
        });
        const bench = async (write) => {
          const start = performance.now();
          for (let i = 0; i < 20; i++)
            await new Promise((resolve, reject) => {
              const tx = db.transaction(
                  "event",
                  write ? "readwrite" : "readonly",
                ),
                s = tx.objectStore("event"),
                req = s.get(1);
              if (write) req.onsuccess = () => s.put(req.result, 1);
              tx.oncomplete = resolve;
              tx.onerror = () => reject(tx.error);
            });
          return (performance.now() - start) / 20;
        };
        const result = [await bench(false), await bench(true)];
        db.close();
        return result;
      });
      await page.getByRole("link", { name: "Duck Race" }).click();
      await page.getByLabel("Race duration (seconds)").fill("15");
      await page.evaluate(() => {
        window.framesDrawn = 0;
        const proto = CanvasRenderingContext2D.prototype,
          save = proto.save,
          restore = proto.restore;
        proto.save = function () {
          if (this.canvas.isConnected && !this.depth) window.framesDrawn++;
          this.depth = (this.depth || 0) + 1;
          save.call(this);
        };
        proto.restore = function () {
          this.depth--;
          restore.call(this);
        };
      });
      await page
        .getByRole("button", { name: "Start Race", exact: true })
        .click();
      await page.locator(".river canvas").waitFor();
      await page.locator(".countdown").waitFor({ state: "hidden" });
      const start = await metrics();
      const fps = await page.evaluate(async () => {
        const n = window.framesDrawn,
          t = performance.now();
        await new Promise((r) => setTimeout(r, 3000));
        return (1000 * (window.framesDrawn - n)) / (performance.now() - t);
      });
      const end = await metrics();
      await cdp.send("HeapProfiler.collectGarbage");
      const heap = (await metrics()).JSHeapUsedSize / 1e6;
      console.log(
        JSON.stringify({
          url,
          load,
          offline,
          script: startup.ScriptDuration * 1000,
          roster,
          nodes,
          storage,
          fps,
          taskPct:
            (100 * (end.TaskDuration - start.TaskDuration)) /
            (end.Timestamp - start.Timestamp),
          heap,
        }),
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
}
