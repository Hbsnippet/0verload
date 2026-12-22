import { expect, test } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  colorScheme: "dark",
  reducedMotion: "reduce",
});
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("/");
  await expect(page.locator(".health")).toHaveText("Healthy");
});
test("touch editing keeps selection on new nodes and supports tap connections", async ({
  page,
}) => {
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await page.locator(".react-flow__controls-fitview").tap();
  const selected = page.locator(".react-flow__node.selected");
  await tap("Edit");
  await tap("Select all nodes");
  await expect(selected).toHaveCount(5);
  await tap("Edit (5)");
  await tap("Duplicate selection");
  await expect(page.locator(".nodecard")).toHaveCount(10);
  await expect(selected).toHaveCount(5);
  await tap("Undo edit");
  await expect(page.locator(".nodecard")).toHaveCount(5);
  await tap("Connect");
  await page.locator(".nodecard").first().tap();
  await page.locator(".nodecard").last().tap();
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);
  await tap("Undo edit");
  await expect(page.locator(".react-flow__edge")).toHaveCount(5);
  await tap("Add");
  await page.locator(".palette").getByText("Worker", { exact: true }).tap();
  await expect(selected).toHaveText(/Worker/);
  await page.locator(".inspector").getByTitle("Close", { exact: true }).tap();
  await tap("Edit (1)");
  await tap("Delete selection");
  await expect(page.locator(".nodecard")).toHaveCount(5);
  await expect(page.locator(".nodecard")).not.toContainText(["Worker"]);
});
test("phone dashboard and navigation remain accessible", async ({ page }) => {
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await tap("Dashboard");
  for (const name of [
    "Demand",
    "Completed",
    "Est. p95",
    "Error rate",
    "Backlog",
  ]) {
    await tap(name);
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByTitle("Close history").tap();
  await page.locator(".strip button").filter({ hasText: "Timeline" }).tap();
  await page.getByTitle("Close timeline").tap();
  await tap("Workspace menu");
  await tap("Import, export & more");
  await expect(page.locator(".commands")).toBeVisible();
  await page.locator(".close-commands").tap();
  await tap("Workspace menu");
  await tap("Scenarios");
  await expect(page.getByRole("dialog")).toBeVisible();
});
