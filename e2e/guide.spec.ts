import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/");
  await expect(page.locator(".health")).toHaveText("Healthy");
});

async function complete(page: Page, answer: string) {
  const guide = page.getByRole("dialog", { name: "First lesson" });
  const click = (name: string) =>
    guide.getByRole("button", { name, exact: true }).click();
  for (const label of ["Add client", "Connect API server", "Connect database"])
    await click(label);
  await expect(guide.locator(".guide-readings")).toContainText("1,000");
  await click(answer);
  await expect(guide.locator(".answer")).toContainText(
    answer === "Database" ? "You got it" : "It’s the database",
  );
  await expect(guide.locator(".guide-readings")).toContainText("40%");
  await click("Explore a fix");
  await click("Add cache and test");
  await expect(guide.locator(".answer")).toContainText("40% to 0%");
  return click;
}

test("lesson keeps the editable graph intact and can open a working cache", async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("First lesson").click();
  await btn("Add client").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".nodecard")).toHaveCount(5);
  await btn("Build").click();
  await expect(page.locator(".nodecard")).toHaveCount(0);
  await btn("Build step by step").click();
  const click = await complete(page, "API server");
  await click("Open in editor");
  await expect(page.locator(".nodecard")).toHaveCount(4);
  await expect(page.locator(".react-flow__edge")).toHaveCount(3);
  await expect(page.locator(".metrics .completed")).toContainText("20,000");
  await page.reload();
  await expect(page.locator(".nodecard")).toHaveCount(4);
  await expect(page.locator(".start-strip")).toHaveCount(0);
});

test("practice shows the next action and optionally points to the cache", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
  const lab = page.locator(".lab");
  const click = (name: string) =>
    lab.getByRole("button", { name, exact: true }).click();
  await click("Start challenge");
  const badge = page.locator(".learning-badge");
  await expect(badge).toContainText("Review");
  await badge.click();
  await click("Hint");
  await click("Hint");
  await click("Show me on the canvas");
  await expect(badge).toHaveAttribute("data-point", "cache");
  await expect(page.locator(".transport .cache")).toHaveCSS(
    "outline-style",
    "dashed",
  );
  await page.locator(".transport .cache").click();
  await badge.click();
  await click("Grade snapshot");
  await expect(lab).toContainText("Challenge solved");
  await click("Restore workspace");
  await expect(badge).toHaveCount(0);
});

test("a small phone can reach the lab after a correct prediction", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.getByRole("button", { name: "First lesson", exact: true }).click();
  const click = await complete(page, "Database");
  const box = await page.locator(".guide-foot").boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(640);
  await click("Try a challenge");
  await expect(page.locator(".lab")).toContainText("Save the database");
});

test("blank canvas explains the next manual connection", async ({ page }) => {
  await page.getByRole("button", { name: "Build", exact: true }).click();
  const add = (name: string) =>
    page.locator(".palette").getByRole("button", { name, exact: true }).click();
  await add("Client");
  await expect(page.locator(".wiring-tip")).toContainText("Add an API server");
  await page.keyboard.press("Escape");
  await add("API server");
  await expect(page.locator(".wiring-tip")).toContainText("Drag the right dot");
  await page.getByTitle("Dismiss wiring tip").click();
  await expect(page.locator(".wiring-tip")).toHaveCount(0);
});
