import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { chromium, expect } from "@playwright/test";
import { digest, service } from "./service.mjs";

async function setup(t) {
  const keys = [
    randomBytes(32).toString("hex"),
    randomBytes(32).toString("hex"),
  ];
  const users = keys.map((k, i) => ({
    alias: i ? "student" : "teacher",
    teacher: !i,
    moderator: !i,
    hash: digest(k),
  }));
  const app = service({
    users,
    dist: process.env.TEST_DIST
      ? new URL("file://" + process.env.TEST_DIST + "/")
      : undefined,
  });
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => app.close());
  const url = "http://127.0.0.1:" + app.address().port;
  const browser = await chromium.launch({
    executablePath: existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : undefined,
  });
  t.after(() => browser.close());
  const errors = [];
  async function open(page) {
    await page.keyboard.press("Control+k");
    await page.getByTitle("Hosted workspace").click();
  }
  const button = (page, name) =>
    page.locator(".ol-hosted").getByRole("button", { name, exact: true });
  const panel = (p) => p.locator(".ol-hosted");
  const close = async (p) => {
    await button(p, "Close").click();
  };
  const rename = async (p, value) => {
    await p.getByLabel("Architecture name").fill(value);
    await p.getByLabel("Architecture name").press("Enter");
  };
  const [a, b] = await Promise.all(
    keys.map(async (key, i) => {
      const page = await browser.newPage();
      page.setDefaultTimeout(10000);
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          !m.text().includes("ERR_INTERNET_DISCONNECTED") &&
          !m.text().includes("403")
        )
          errors.push(m.text());
      });
      page.on("dialog", (d) =>
        d.accept(d.type() === "prompt" ? "Check labels" : undefined),
      );
      await page.goto(url);
      await page.getByLabel("Architecture name").waitFor();
      await open(page);
      await page.getByLabel("Access token").fill(key);
      await button(page, "Sign in").click();
      await expect(panel(page)).toContainText(users[i].alias);
      return page;
    }),
  );
  return { a, b, button, open, close, rename, panel, errors };
}
test("two contexts commit, follow, reconnect after conflict and revoke", async (t) => {
  const { a, b, button, open, close, rename, panel, errors } = await setup(t);
  await button(a, "Create room").click();
  await button(a, "Invite editor").click();
  await b
    .getByLabel("Join code")
    .fill(await a.getByLabel("Invite code").inputValue());
  await button(b, "Join").click();
  await expect(panel(b)).toContainText("revision 0");
  await close(b);
  await rename(b, "Student edit");
  await open(b);
  await button(b, "Commit edits").click();
  await expect(panel(a)).toContainText("revision 1");
  await close(a);
  await expect(a.getByLabel("Architecture name")).toHaveValue("Student edit");
  await close(b);
  await b.mouse.move(410, 310);
  await expect(a.locator(".ol-remote-cursor")).toContainText("student");
  await b.context().setOffline(true);
  await rename(b, "Local draft");
  await rename(a, "Teacher edit");
  await open(a);
  await button(a, "Commit edits").click();
  await expect(panel(a)).toContainText("revision 2");
  await b.context().setOffline(false);
  await open(b);
  await expect(panel(b)).toContainText("Remote changes waiting");
  await button(b, "Reload room").click();
  await expect(panel(b)).toContainText("revision 2");
  await close(b);
  await expect(b.getByLabel("Architecture name")).toHaveValue("Teacher edit");
  await open(b);
  await button(a, "Revoke").click();
  await expect(panel(b)).toContainText("Access revoked");
  assert.deepEqual(errors, []);
});

test("publish, update, fork, moderate and withdraw a template", async (t) => {
  const { a, b, button, open, close, rename, panel, errors } = await setup(t);
  await close(a);
  await rename(a, "Sample topology");
  await open(a);
  await button(a, "Exchange").click();
  await button(a, "Publish current").click();
  await button(a, "Publish update").click();
  await button(b, "Exchange").click();
  await b.getByLabel("Search templates").fill("topology");
  await button(b, "Search").click();
  await expect(panel(b)).toContainText("teacher · v2");
  await button(b, "Report").click();
  await expect(panel(b)).toContainText("Report filed");
  await button(b, "Fork").click();
  await expect(b.getByLabel("Architecture name")).toHaveValue(
    "Sample topology",
  );
  await button(a, "Search").click();
  await expect(panel(a)).toContainText("Check labels");
  await button(a, "Dismiss").click();
  await button(a, "Unpublish").click();
  await open(b);
  await button(b, "Exchange").click();
  await expect(panel(b).locator("fieldset")).toBeEnabled();
  await expect(button(b, "Fork")).toHaveCount(0);
  assert.deepEqual(errors, []);
});

test("student starter, submission and teacher grading", async (t) => {
  const { a, b, button, open, panel, errors } = await setup(t);
  await button(a, "Classroom").click();
  await a.getByLabel("Student alias").fill("student");
  await button(a, "Assign").click();
  await expect(button(a, "Grade")).toBeDisabled();
  await button(b, "Classroom").click();
  await button(b, "Open starter").click();
  await expect(b.getByLabel("Architecture name")).toHaveValue(
    "Save the database",
  );
  await b.getByText("Insert cache", { exact: true }).click();
  await open(b);
  await button(b, "Classroom").click();
  await button(b, "Submit graph").click();
  await expect(panel(b)).toContainText("Submitted");
  await expect(button(b, "Grade")).toHaveCount(0);
  await button(a, "Classroom").click();
  await button(a, "Grade").click();
  await expect(panel(a)).toContainText("Practice score · 100/100");
  assert.deepEqual(errors, []);
});
