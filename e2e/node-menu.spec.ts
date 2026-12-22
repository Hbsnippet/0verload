import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("/");
  await expect(page.locator(".health")).toHaveText("Healthy");
  await page.waitForTimeout(400);
});

test("right-click acts on just the targeted node and undo restores links", async ({
  page: p,
}) => {
  const cards = p.locator(".nodecard");
  const db = cards.filter({ hasText: "Database" });
  const menu = p.getByRole("dialog", { name: "Actions for Database" });
  await cards.first().click();
  await expect(p.locator(".inspector")).toBeVisible();
  await p.keyboard.press("Escape");
  await db.click({ button: "right" });
  await expect(menu).toBeVisible();
  await p.waitForTimeout(300);
  await p.screenshot({ path: test.info().outputPath("desktop.png") });
  await p.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await db.hover();
  await p.mouse.down();
  await p.waitForTimeout(680);
  await p.mouse.up();
  await p.waitForTimeout(200);
  await expect(menu).toBeVisible();
  await p.mouse.click(10, 10);
  await expect(menu).toHaveCount(0);
  await db.click({ button: "right" });
  await menu.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(p.locator(".inspector h3")).toHaveText("Database");
  await p.keyboard.press("Escape");
  await cards.first().click();
  await p.keyboard.press("Escape");
  await db.click({ button: "right" });
  await menu.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(db).toHaveCount(0);
  await expect(cards).toHaveCount(4);
  await expect(p.locator(".react-flow__edge")).toHaveCount(3);
  await p.keyboard.press("Control+z");
  await expect(db).toHaveCount(1);
  await expect(p.locator(".react-flow__edge")).toHaveCount(5);
});

test.describe("touch gestures", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  test("hold for actions, tap for settings, drag to move", async ({
    page: p,
  }) => {
    const session = await p.context().newCDPSession(p);
    const db = p.locator(".nodecard").filter({ hasText: "Database" });
    const menu = p.getByRole("dialog", { name: "Actions for Database" });
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      x = 0,
      y = 0,
    ) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    async function press(drag = false) {
      const box = (await db.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      await touch("touchStart", x, y);
      if (drag) {
        await touch("touchMove", x + 15, y);
        await p.waitForTimeout(65);
        await touch("touchMove", x + 32, y);
        await p.waitForTimeout(65);
        await touch("touchMove", x + 55, y);
      }
      await p.waitForTimeout(680);
      await touch("touchEnd");
      await p.waitForTimeout(220);
    }
    await press();
    await expect(menu).toBeVisible();
    await expect(p.locator(".inspector")).toHaveCount(0);
    await p.screenshot({ path: test.info().outputPath("phone.png") });
    await menu.getByRole("button", { name: "Edit", exact: true }).tap();
    await expect(p.locator(".inspector h3")).toHaveText("Database");
    await p.locator(".inspector").getByTitle("Close", { exact: true }).tap();
    await db.tap();
    await expect(p.locator(".inspector")).toBeVisible();
    await p.locator(".inspector").getByTitle("Close", { exact: true }).tap();
    const initial = (await db.boundingBox())!.x;
    await press(true);
    expect((await db.boundingBox())!.x).toBeGreaterThan(initial + 15);
    await expect(menu).toHaveCount(0);
    await press();
    await menu.getByRole("button", { name: "Delete", exact: true }).tap();
    await expect(db).toHaveCount(0);
    await p.getByLabel("Undo edit", { exact: true }).tap();
    await expect(db).toHaveCount(1);
  });
});
