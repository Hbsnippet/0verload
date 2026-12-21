import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
  args: ["--enable-precise-memory-info"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("requestfailed", (r) => errors.push(r.url()));
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", ({ data: { s } }) => {
          if (!s) return;
          if (s.generated !== s.success + s.failed + s.pending)
            throw Error("Unbalanced request counts");
          window.latest = {
            time: s.time,
            generated: s.generated,
            pending: s.pending,
            success: s.success,
            failed: s.failed,
            ok: s.ok,
          };
          window.samples = (window.samples || 0) + 1;
        });
      }
    };
  });
  await page.goto(process.argv[2] || "http://localhost:4192");
  await expect(page.locator(".health")).toHaveText("Healthy");
  await page.getByLabel("Speed").selectOption("4");
  const rate = page.getByLabel("Traffic (rps)", { exact: true });
  await rate.fill("100000");
  await rate.press("Enter");
  const cdp = await page.context().newCDPSession(page);
  let previous;
  for (let i = 0; i < 12; i++) {
    if (i === 2) await page.getByText("Insert cache", { exact: true }).click();
    if (i === 5) await page.getByTitle("Kill API 01").click();
    if (i === 7) await page.getByTitle("Scale API 02").click();
    if (i === 9) await page.getByTitle("Restore API 01").click();
    await page.waitForTimeout(10000);
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const { nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
    const sample = await page.evaluate(() => ({
      ...window.latest,
      samples: window.samples,
    }));
    console.log(
      JSON.stringify({ ...sample, usedSize, nodes, jsEventListeners }),
    );
    const expected = i < 2 ? 12000 : i === 5 || i === 6 ? 60000 : 100000;
    // Hits complete one tick earlier than misses. Each active API can
    // round a fractional hit up or down at either window boundary.
    const tolerance = i >= 9 ? 3 : 0;
    assert.ok(
      Math.abs(sample.ok - expected) <= tolerance,
      JSON.stringify(sample),
    );
    if (previous) {
      assert.ok(sample.samples > previous.samples);
      assert.equal(
        sample.generated - previous.generated,
        (sample.time - previous.time) * 100,
      );
      if ([3, 4, 8, 10, 11].includes(i)) {
        assert.equal(sample.failed, previous.failed);
        assert.equal(
          sample.success - previous.success,
          sample.generated -
            previous.generated +
            previous.pending -
            sample.pending,
        );
      }
    }
    previous = sample;
    assert.equal(page.workers().length, 1);
  }
  await page.goto("about:blank");
  await expect.poll(() => page.workers().length).toBe(0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
