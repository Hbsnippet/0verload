import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", console.error);
p.on("console", (e) => {
  if (e.type() === "error") console.error(e.text());
});
await p.goto(process.argv[2]);
await p.getByTitle("Focus mode").click();
const c = await p.context().newCDPSession(p);
mkdirSync("test-results/review", { recursive: true });
const out = spawn(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "image2pipe",
    "-r",
    "24",
    "-i",
    "-",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-threads",
    "2",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "test-results/review/demo.mp4",
  ],
  { stdio: ["pipe", "ignore", "inherit"] },
);
let latest;
c.on("Page.screencastFrame", ({ data, sessionId }) => {
  latest = Buffer.from(data, "base64");
  c.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await c.send("Page.startScreencast", { format: "jpeg", quality: 85 });
const video = setInterval(() => {
  if (latest) out.stdin.write(latest);
}, 1000 / 24);
await p.getByRole("button", { name: "Run demo" }).click();
await p.evaluate(() => {
  window.framesObserved = 0;
  function tick() {
    window.framesObserved++;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
});
for (const [sec, label] of [
  [2, "healthy"],
  [11, "overload"],
  [22, "cache"],
  [31, "offline"],
  [43, "recovered"],
  [45, "complete"],
]) {
  await p.waitForFunction(
    (sec) =>
      parseInt(document.querySelector(".sim").textContent.split(":").at(-1)) >=
      sec,
    sec,
    { timeout: 20000 },
  );
  await p.screenshot({ path: "test-results/review/" + label + ".png" });
  console.log(
    label,
    await p
      .locator(".metrics")
      .innerText()
      .then((t) => t.replaceAll("\n", " ")),
    await p.evaluate(() => [
      performance.now(),
      window.framesObserved,
      performance.memory.usedJSHeapSize,
    ]),
  );
}
clearInterval(video);
await c.send("Page.stopScreencast");
await c.detach();
out.stdin.end();
await once(out, "exit");
await b.close();
