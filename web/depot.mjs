import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.URL || "http://127.0.0.1:5173");
  await p.locator("canvas").waitFor();
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(800);
    await p.screenshot({ path: "../docs/screenshots/depot-" + width + ".png" });
    console.log(
      width,
      await p.evaluate(() => document.documentElement.scrollWidth),
    );
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(600);
  await p.mouse.click(665, 448);
  assert.match(await p.locator("dialog").innerText(), /TP-101/);
  await p.keyboard.press("Escape");
  await p.mouse.move(615, 385);
  await p.mouse.down();
  await p.mouse.move(680, 430, { steps: 4 });
  await p.mouse.up();
  await click("Reset camera");
  await click("Zoom in");
  await click("Zoom out");
  await click("Rotate left");
  await click("Rotate right");
  await click("Reset camera");
  await click("Hide panels");
  await click("Show panels");
  await p.locator(".yardStats button").first().click();
  await p.locator(".yardRows button").last().click();
  await click("Rotate left");
  await click("Rotate right");
  await click("Next vehicle");
  await click("Previous vehicle");
  await click("Inspect truck");
  await p.locator("dialog").waitFor();
  await p.keyboard.press("Escape");
  await click("View GPS map");
  await p.locator(".pin").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS depot and GPS navigation");
} finally {
  await b.close();
}
