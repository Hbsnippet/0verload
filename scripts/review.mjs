import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const [url, prefix] = process.argv.slice(2);
for (const [width, height] of [
  [1366, 768],
  [1440, 900],
]) {
  const p = await browser.newPage({ viewport: { width, height } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.route("**/assets/run-*.js", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        "let sampleClock=0;performance.now=()=>sampleClock+=100;" +
        (await response.text()),
    });
  });
  await p.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", (e) => {
          if (e.data.s.time >= 2000 && !window.snap) {
            window.snap = e.data.s.time;
            this.terminate();
          }
        });
      }
    };
  });
  await p.goto(url);
  await p.waitForFunction(() => window.snap);
  await p.waitForTimeout(300);
  console.log(width, await p.evaluate(() => window.snap));
  await p.keyboard.press("f");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "test-results/review/" + prefix + width + ".png" });
  await p.close();
}
await browser.close();
