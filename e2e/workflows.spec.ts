import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("challenge, advisor, classroom and incident recovery", async ({
  page,
}, info) => {
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => {
    throw e;
  });
  const lab = page.locator(".lab");
  const click = (t) =>
    lab.getByRole("button", { name: t, exact: true }).click();
  const shot = (id) => page.screenshot({ path: info.outputPath(id + ".png") });
  const open = () => page.getByTitle("Learn", { exact: true }).click();

  await page.goto("/");
  await open();
  await click("Start challenge");
  await expect(page.locator(".learning-badge")).toContainText("Review", {
    timeout: 10000,
  });
  await shot("trigger");
  await open();
  await click("Grade snapshot");
  await click("Hint");
  await click("Hint");
  await click("Solution explanation");
  await shot("failure");
  await click("Advisor");
  await click("Apply capacity");
  await click("Undo change");
  await page.keyboard.press("Escape");
  await page.getByText("Insert cache", { exact: true }).click();
  await open();
  await click("Grade snapshot");
  await expect(lab).toContainText("100/100");
  await shot("grading");
  await click("Classroom");
  const download = page.waitForEvent("download");
  await click("Export assignment");
  await lab
    .locator("input[type=file]")
    .setInputFiles(await (await download).path());
  await expect(lab).toContainText("Assignment loaded");
  await click("Export result");
  await click("Incidents");
  await expect(lab).toContainText("Throughput restored", { timeout: 12000 });
  await shot("incident");
  await click("Review practice");
  await lab.locator("input[type=checkbox]").check();
  await lab.locator("select").selectOption("5");
  await click("Retry");
  await open();
  await expect(lab.getByText("Hint", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  await click("Restore workspace");
});
test("gallery, sharing and exports", async ({ page: p, baseURL }, info) => {
  const base = baseURL!;
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 180));
  });
  p.on("dialog", (d) => d.accept());
  p.setDefaultTimeout(7000);
  await p.goto(base);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.getByTitle("Scenarios", { exact: true }).click();
  await p.locator(".olPreview").waitFor();
  await p.screenshot({ path: info.outputPath("gallery.png") });
  await p.getByLabel("Find a scenario or tag").fill("storage");
  await p
    .locator(".olOptions button")
    .filter({ hasText: "Hot partition" })
    .click();
  await p.locator(".olStages button").nth(1).click();
  await btn("Fork scenario").click();
  assert.equal(
    await p.getByLabel("Architecture name").inputValue(),
    "Hot partition",
  );
  console.log("Gallery search, detail, fault and fork OK");
  await p.getByTitle("Share", { exact: true }).click();
  const url = await p.getByLabel("Share URL").inputValue();
  await p.keyboard.press("Escape");
  await p.goto(url);
  if (!(await p.locator(".ollink").count())) await p.reload();
  await btn("Keep current").click();
  assert.equal(
    await p.getByLabel("Architecture name").inputValue(),
    "Hot partition",
  );
  await p.goto(url);
  if (!(await p.locator(".ollink").count())) await p.reload();
  await btn("Open shared graph").click();
  assert.equal(
    await p.getByLabel("Architecture name").inputValue(),
    "Shared experiment",
  );
  console.log("Share and preview OK");
  await p.goto(base + "/#ol=bad");
  if (!(await p.locator(".ollink").count())) await p.reload();
  await p.locator(".ollink").waitFor();
  assert.ok((await p.locator(".ollink").innerText()).includes("Invalid"));
  await p.keyboard.press("Escape");
  assert.equal(
    await p.getByLabel("Architecture name").inputValue(),
    "Shared experiment",
  );
  console.log("Invalid fragment OK");
  await p.locator(".react-flow__controls-zoomout").click();
  await p.getByTitle("Commands and shortcuts").click();
  await p.getByTitle("Export SVG or PNG").click();
  await p.getByLabel("Light background").check();
  for (const type of ["PNG", "SVG", "JSON"]) {
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      btn(type).click(),
    ]);
    const data = fs.readFileSync(await dl.path());
    console.log(type, data.length);
    if (type === "PNG") assert.ok(data.readUInt32BE(16) > 1200);
    if (type === "SVG")
      assert.equal(data.toString().match(/rps capacity/g).length, 5);
    if (type === "JSON") assert.equal(JSON.parse(data).nodes.length, 5);
  }
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "Workspace menu" }).click();
  await p.getByTitle("Scenarios", { exact: true }).click();
  await p.locator(".olPreview").waitFor();
  await p.screenshot({ path: info.outputPath("phone.png") });
  assert.deepEqual(errors, []);
});
