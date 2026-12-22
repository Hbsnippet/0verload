import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".health")).toHaveText("Healthy");
  await page.waitForTimeout(400);
});
test("preview a live route from a wire or drag, apply once and undo", async ({
  page: p,
}) => {
  const path = p.locator(
    '.react-flow__edge[data-id="c>l"] .react-flow__edge-interaction',
  );
  const dialog = p.getByRole("dialog", { name: "Insert on route" });
  // A horizontal SVG path has zero bounding height despite its hit stroke.
  const box = (await path.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y;
  await p.mouse.click(x, y);
  await expect(dialog).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(path).toHaveCount(1);
  await p.locator(".palette").getByText("Redis cache", { exact: true }).hover();
  await p.mouse.down();
  await p.mouse.move(x, y, { steps: 12 });
  await p.mouse.move(x + 1, y);
  await p.mouse.up();
  await expect(dialog.getByLabel("Component to insert")).toHaveValue(
    "Redis cache",
  );
  await dialog.getByLabel("Component to insert").selectOption("API gateway");
  await p.waitForTimeout(300);
  await p.screenshot({ path: test.info().outputPath("route-desktop.png") });
  await dialog.getByText("Insert & reroute").click();
  await expect(path).toHaveCount(0);
  await expect(p.locator(".nodecard")).toHaveCount(6);
  await expect(p.locator(".react-flow__edge")).toHaveCount(6);
  await p.getByTitle("Undo edit").click();
  await expect(path).toHaveCount(1);
  await expect(p.locator(".nodecard")).toHaveCount(5);
});
test.describe("phone", () => {
  test.use({
    viewport: { width: 360, height: 760 },
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  test("insert on a specific route from Add and undo", async ({ page: p }) => {
    const tap = (name: string) =>
      p.getByRole("button", { name, exact: true }).tap();
    await tap("Add");
    await tap("Insert on route");
    const dialog = p.getByRole("dialog", { name: "Insert on route" });
    await dialog.getByLabel("Current connection").selectOption("3");
    await expect(dialog.getByLabel("Component to insert")).toHaveValue(
      "Redis cache",
    );
    await p.waitForTimeout(300);
    await p.screenshot({ path: test.info().outputPath("route-phone.png") });
    await tap("Insert & reroute");
    await expect(p.locator('.react-flow__edge[data-id="a>d"]')).toHaveCount(0);
    await expect(p.locator('.react-flow__edge[data-id="b>d"]')).toHaveCount(1);
    await tap("Undo edit");
    await expect(p.locator('.react-flow__edge[data-id="a>d"]')).toHaveCount(1);
  });
});

test("load balancer picker explains existing pools and preserves manual wiring", async ({
  page: p,
}) => {
  await p
    .locator(".palette")
    .getByText("Load balancer", { exact: true })
    .click();
  const dialog = p.getByRole("dialog", { name: "Insert on route" });
  await expect(dialog).toContainText("already has a load balancer");
  await dialog.getByText("Add unconnected").click();
  await expect(p.locator(".react-flow__edge")).toHaveCount(5);
  await expect(p.locator(".nodecard")).toHaveCount(6);
});
