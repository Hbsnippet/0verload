import { test, expect } from "@playwright/test";
test("edit scaling, retries, regions and illustrative pricing", async ({
  page,
}) => {
  await page.goto("/");
  const panel = page.getByRole("complementary", { name: "Inspector" });
  const field = (name: string) => panel.getByLabel(name, { exact: true });
  async function commit(name: string, value: string) {
    await field(name).fill(value);
    await field(name).press("Enter");
    await expect(field(name)).toHaveValue(value);
  }
  const card = page.locator(".nodecard").filter({ hasText: "API 01" });
  await card.locator("strong").click();
  await panel.getByRole("combobox",{name:"Region",exact:true}).selectOption("West");
  await panel.getByText("Autoscaling").click();
  await commit("Maximum", "4");
  await commit("Minimum", "2");
  await commit("Scale in (%)", "20");
  await commit("Scale out (%)", "75");
  await expect(panel).toContainText("2 / 2");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel).toHaveClass(/sheet/);
  await expect
    .poll(async () => {
      const c = await card.boundingBox(),
        p = await panel.boundingBox();
      return !!p && !!c && (p.y + p.height < c.y || p.y > c.y + c.height);
    })
    .toBe(true);
  await panel.getByTitle("Close", { exact: true }).click();
  await page.getByTitle("Traffic settings", { exact: true }).click();
  await panel.getByText("Retry policy").click();
  await commit("Retries per read", "2");
  await commit("Budget (%)", "5");
  await panel.getByText("Regions", { exact: true }).click();
  await commit("East → West (ms)", "95");
  await panel.getByTitle("Disable West").click();
  await expect(card).toContainText("Offline");
  await panel.getByTitle("Restore West").click();
  await expect(card).toContainText("Healthy");
  await panel.getByText("Illustrative cost").click();
  await commit("$/GB transfer", "0.25");
  await expect(panel.getByText("Projected month").locator("..")).toContainText(
    "$",
  );
  await page.reload();
  await expect(card).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.overload));
  expect(saved).toMatchObject({
    version: 2,
    pricing: { transfer: 0.25 },
    retries: 2,
    budget: 5,
    outages: [],
  });
  expect(saved.latency[0][1]).toBe(95);
  expect(saved.nodes.find((n: { id: string }) => n.id === "a")).toMatchObject({
    region: "West",
    minReplicas: 2,
    maxReplicas: 4,
  });
});

test("star link opens the repository from the top bar and phone menu", async ({
  page,
}) => {
  await page.goto("/");
  const star = page.getByRole("link", { name: /Star Overload on GitHub/ });
  for (const width of [1440, 1101, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(star).toBeInViewport({ ratio: 1 });
    await expect(star).toHaveAttribute(
      "href",
      "https://github.com/Hbsnippet/0verload",
    );
    await expect(star).toHaveAttribute("target", "_blank");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(star).toBeHidden();
  await page.getByRole("button", { name: "Workspace menu" }).click();
  await expect(star).toBeInViewport({ ratio: 1 });
});
