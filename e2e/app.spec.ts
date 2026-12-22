import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  page.on("console", (m) => {
    if (m.type() === "error") throw Error(m.text());
  });
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await expect(page.locator(".health")).toHaveText("Healthy");
});
test("demo and restore", async ({ page: p }) => {
  await p.getByLabel("Architecture name").fill("Mine");
  await p.getByLabel("Architecture name").press("Enter");
  await p.getByRole("button", { name: "Run demo" }).click();
  await expect(p.locator(".chapters [aria-current]")).toContainText("Baseline");
  await expect(p.locator(".metrics")).toContainText("24,000", {
    timeout: 15000,
  });
  await expect(
    p.locator(".nodecard").filter({ hasText: "Database" }),
  ).toContainText("5,000", { timeout: 15000 });
  await expect(p.locator(".metrics")).toContainText("40.00", {
    timeout: 16000,
  });
  await expect(p.locator(".metrics .completed")).toContainText("100,000", {
    timeout: 16000,
  });
  await expect(p.getByText(/demo complete/)).toBeVisible({ timeout: 15000 });
  await expect(p.locator(".chapters .done")).toHaveCount(5);
  await p.getByRole("button", { name: "Compare windows" }).click();
  await expect(p.locator(".replay-results")).toContainText(
    "12,000 → 100,000 rps",
  );
  await expect(p.locator(".replay-results")).toContainText(
    "60,000 → 100,000 rps",
  );
  await p.getByTitle("Close timeline").click();
  await p.getByText("Restart").click();
  await expect(p.locator(".nodecard")).toHaveCount(5);
  await p.locator("header").getByText("Exit demo").click();
  await expect(p.getByLabel("Architecture name")).toHaveValue("Mine");
});
test("edit and exchange", async ({ page: p }) => {
  const capacity = p.getByLabel("Capacity (rps)", { exact: true });
  await p.locator(".nodecard strong").filter({ hasText: "Database" }).click();
  await capacity.fill("31000");
  await capacity.press("Enter");
  await p.keyboard.press("Control+z");
  await expect(capacity).toHaveValue("12000");
  await p.getByTitle("Commands and shortcuts").click();
  await p.getByTitle("Redo").click();
  await p.reload();
  await p.locator(".nodecard strong").filter({ hasText: "Database" }).click();
  await expect(capacity).toHaveValue("31000");
  await p.keyboard.press("Escape");
  const download = p.waitForEvent("download");
  await p.getByTitle("Commands and shortcuts").click();
  await p.getByTitle("Export JSON").click();
  const path = await (await download).path();
  await p.getByTitle("Commands and shortcuts").click();
  await p.getByTitle("Load Blank").click();
  await expect(p.locator(".nodecard")).toHaveCount(0);
  const file = p.locator("input[type=file]");
  await file.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(p.getByRole("alert")).toContainText("Invalid");
  await file.setInputFiles(path!);
  await expect(p.locator(".nodecard")).toHaveCount(5);
  await p.getByTitle("Commands and shortcuts").click();
  await p.getByTitle("Load Async jobs").click();
  await expect(p.locator(".nodecard")).toHaveCount(6);
  await p.getByLabel("Filter library").press("f");
  await expect(p.getByTitle("Pause")).toBeVisible();
  await p.getByLabel("Filter library").blur();
  await p.keyboard.press("Space");
  await expect(p.getByTitle("Play", { exact: true })).toBeVisible();
});
test("drag and validate connections", async ({ page: p }) => {
  const nodes = p.locator(".react-flow__node"),
    edges = p.locator(".react-flow__edge");
  await p
    .locator(".palette button")
    .filter({ hasText: "Worker" })
    .dragTo(p.locator(".board"), { targetPosition: { x: 340, y: 80 } });
  await expect(nodes).toHaveCount(6);
  async function connect(a: number, b: number) {
    const from = await nodes.nth(a).locator(".source").boundingBox(),
      to = await nodes.nth(b).locator(".target").boundingBox();
    await p.mouse.move(from!.x + 5, from!.y + 5);
    await p.mouse.down();
    await p.mouse.move(to!.x + 5, to!.y + 5, { steps: 20 });
    await p.mouse.up();
  }
  await connect(2, 1);
  await expect(p.getByRole("alert")).toContainText("Cycles");
  await connect(2, 4);
  await expect(p.getByRole("alert")).toContainText("Duplicate");
  await connect(3, 2);
  await expect(edges).toHaveCount(6);
  await nodes.nth(0).click();
  await p.keyboard.press("Control+d");
  await expect(nodes).toHaveCount(7);
});
test("screens and alignment", async ({ page: p }) => {
  for (const [width, height] of [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [390, 844],
    [921, 768],
  ]) {
    await p.setViewportSize({ width, height });
    await p.reload();
    await expect(p.locator(".health")).toHaveText("Healthy");
    await p.waitForTimeout(1600);
    await p.screenshot({ path: "test-results/" + width + ".png" });
    expect(
      await p.evaluate(() => {
        const box = document.querySelector(".board")!.getBoundingClientRect();
        return [...document.querySelectorAll(".nodecard")].every((n) => {
          const b = n.getBoundingClientRect();
          return (
            b.top >= box.top - 1 &&
            b.bottom <= box.bottom + 1 &&
            b.left >= box.left - 1 &&
            b.right <= box.right + 1
          );
        });
      }),
    ).toBe(true);
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
    expect(
      await p.locator(".board canvas").evaluate((c: HTMLCanvasElement) =>
        c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height)
          .data.some((v) => v > 0),
      ),
    ).toBeTruthy();
  }
});
test("spike, manual recovery and restore", async ({ page: p }) => {
  await p.getByText("Spike", { exact: true }).click();
  await expect(p.locator(".metrics")).toContainText("24,000");
  await expect(p.getByLabel("Traffic (rps)", { exact: true })).toHaveValue(
    "1000",
    { timeout: 9000 },
  );
  await p.getByLabel("Traffic (rps)", { exact: true }).fill("100000");
  await p.keyboard.press("Enter");
  await p.getByText("Insert cache").click();
  await expect(
    p.locator(".nodecard").filter({ hasText: "Database" }),
  ).toContainText("5,000");
  await p.getByTitle("Kill API 01").click();
  await expect(p.locator(".metrics")).toContainText("40.00");
  await p.getByTitle("Scale API 02").click();
  await expect(p.locator(".metrics .completed")).toContainText("100,000");
  await p.getByTitle("Restore API 01").click();
  await expect(p.locator(".health")).toHaveText("Healthy");
  await p.getByTitle("Reset", { exact: true }).click();
  await expect(p.locator(".strip")).toContainText("Failed 0");
});
test.describe("high DPI", () => {
  test.use({ deviceScaleFactor: 2, reducedMotion: "reduce" });
  test("particles stay on paths after zoom", async ({ page }) => {
    await page.locator(".react-flow__controls-zoomout").click();
    await page.waitForTimeout(800);
    const result = await page.evaluate(() => {
      const path = document.querySelector<SVGPathElement>(
        ".react-flow__edge-path",
      )!;
      const canvas =
        document.querySelector<HTMLCanvasElement>(".board canvas")!;
      const box = canvas.getBoundingClientRect();
      const ctx = canvas.getContext("2d")!;
      const len = path.getTotalLength();
      let hits = 0;
      for (let i = 0; i <= 100; i++) {
        const point = path
          .getPointAtLength((i * len) / 100)
          .matrixTransform(path.getScreenCTM()!);
        const x = Math.round((point.x - box.x) * devicePixelRatio),
          y = Math.round((point.y - box.y) * devicePixelRatio);
        if (ctx.getImageData(x, y, 1, 1).data[3] > 150) hits++;
      }
      return hits;
    });
    expect(result).toBeGreaterThan(2);
  });
});

test("theme follows system until chosen and preserves phone routes", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await p.emulateMedia({ colorScheme: "light" });
  await expect(p.locator("html")).toHaveAttribute("data-theme", "light");
  await p.getByTitle("Pause", { exact: true }).click();
  const routes = p.locator(".react-flow__edge-path");
  const lengths = () =>
    routes.evaluateAll((paths) =>
      paths.map((n) => (n as SVGPathElement).getTotalLength()),
    );
  await expect
    .poll(async () => (await lengths()).filter((l) => l > 10).length)
    .toBe(5);
  const initial = await lengths();
  const time = await p.locator(".sim").innerText();
  await p.getByTitle("Switch to dark mode").click();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await lengths()).toEqual(initial);
  expect(await p.locator(".sim").innerText()).toBe(time);
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("Space expands library sections without starting a paused run", async ({
  page,
}) => {
  await page.getByTitle("Pause", { exact: true }).click();
  const group = page
    .locator("summary")
    .filter({ hasText: "Edge & resilience" });
  await group.focus();
  await page.keyboard.press("Space");
  await expect(
    page.locator(".palette").getByText("DNS", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTitle("Play", { exact: true })).toBeVisible();
});

test("grid stays legible through zoom, focus, theme and demo changes", async ({
  page,
}) => {
  const grid = page.locator(".canvas-grid");
  const check = async () => {
    await expect(grid).toBeVisible();
    await expect(grid).toHaveCSS("background-image", /radial-gradient/);
    const pitch = await grid.evaluate((e) =>
      parseFloat(getComputedStyle(e).backgroundSize),
    );
    expect(pitch).toBeGreaterThanOrEqual(12.75);
    expect(pitch).toBeLessThanOrEqual(25.5);
  };
  await check();
  await page.locator(".react-flow__controls-zoomout").click();
  await check();
  await page.getByTitle("Reset zoom to 100%").click();
  await expect(page.locator(".zoom-readout")).toHaveText("100%");
  await expect(grid).toHaveCSS("background-size", "17px 17px");
  await page.getByTitle("Switch to dark mode").click();
  await page.getByTitle("Focus mode").click();
  await check();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Run demo" }).click();
  await check();
});

test("inspect a pinned metric window while simulation advances", async ({
  page,
}) => {
  await expect(page.locator(".sim")).toContainText("00:01");
  await page
    .getByRole("button", { name: "Inspect Error rate history" })
    .press("Enter");
  const dialog = page.getByRole("dialog", { name: "Metric history" });
  const slider = dialog.getByRole("slider");
  const max = await slider.getAttribute("max");
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await dialog.getByRole("button", { name: "Demand" }).click();
  await expect(dialog.locator("b")).toHaveText("1,000");
  const time = await page.locator(".sim").innerText();
  await expect(page.locator(".sim")).not.toHaveText(time);
  expect(await slider.getAttribute("max")).toBe(max);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("spikes stay temporary during pause, reset and reload", async ({
  page,
}) => {
  const demand = page.getByLabel("Traffic (rps)", { exact: true });
  await page.getByTitle("Pause", { exact: true }).click();
  await page.getByText("Spike", { exact: true }).click();
  await page.waitForTimeout(5100);
  await expect(demand).toHaveValue("100000");
  await page.getByTitle("Reset", { exact: true }).click();
  await expect(demand).toHaveValue("1000");
  await page.getByText("Spike", { exact: true }).click();
  await page.getByLabel("Architecture name").fill("Spike test");
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(demand).toHaveValue("1000");
  await expect(page.getByLabel("Architecture name")).toHaveValue("Spike test");
});

test("find the dropping service and inspect it during a spike", async ({
  page,
}) => {
  await page.getByText("Spike", { exact: true }).click();
  const signal = page.locator(".signal");
  await expect(signal).toContainText("Dropping");
  await expect(signal).toContainText("Database");
  await signal.click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByTitle("End spike").click();
  await expect(page.getByLabel("Traffic (rps)", { exact: true })).toHaveValue(
    "1000",
  );
});
