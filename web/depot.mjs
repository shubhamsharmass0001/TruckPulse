import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.URL || "http://127.0.0.1:5173");
  await p.locator("canvas").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.getByRole("button", { name: "Play animation" }).waitFor();
  const snap = (name) =>
    p.screenshot({ path: "../docs/screenshots/depot-" + name + ".png" });
  const canvas = p.locator("canvas");
  const pixels = () => canvas.evaluate((el) => el.toDataURL());
  const tag = p.locator('[data-truck="DT-101"]');
  await tag.waitFor({ state: "attached" });
  assert.deepEqual(
    await p
      .locator("[data-truck]")
      .evaluateAll((tags) => tags.map((tag) => tag.dataset.truck).sort()),
    Array.from({ length: 12 }, (_, i) => "DT-" + (101 + i)),
  );
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(800);
    await snap(width);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 390) {
      await click("View entire depot");
      await p.getByRole("button", { name: "Show panels" }).waitFor();
      await click("Reset camera");
      await p.locator(".compactActions select").waitFor();
      await click("Toggle fleet list");
      await click("Toggle fleet list");
    }
    console.log(
      width,
      await p.evaluate(() => document.documentElement.scrollWidth),
    );
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(600);
  // Click the cab at its projected roof position, then check that the
  // renderer resolves the right 3D object through its depth buffer.
  const pickTruck = async () => {
    const point = await tag.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.bottom + 3];
    });
    await p.mouse.click(...point);
    assert.match(await p.locator("dialog").innerText(), /DT-101/);
    const diagram = p.getByLabel("Truck component diagram");
    assert.match(await diagram.textContent(), /Daimler Truck/);
    assert.match(await diagram.textContent(), /DT/);
    await p.keyboard.press("Escape");
  };
  await pickTruck();
  const exterior = await pixels();
  await click("Show warehouse interior");
  await p.waitForTimeout(300);
  assert.ok(exterior !== (await pixels()), "Roof cutaway changes geometry");
  await click("Show warehouse roofs");
  await click("View entire depot");
  await p.waitForTimeout(350);
  await snap("campus");
  assert.equal(await p.locator(".yardTag:not(.faultTag):visible").count(), 0);
  assert.ok(await p.locator(".yardRight").isHidden());
  await click("Reset camera");
  await p.locator(".yardRight").waitFor();
  await click("Watch loading bay");
  await p.getByRole("button", { name: "Show warehouse roofs" }).waitFor();
  await p.waitForTimeout(400);
  await snap("loading");
  const still = await pixels();
  await p.waitForTimeout(350);
  assert.ok(still === (await pixels()), "Reduced motion should hold the scene");
  await click("Change animation speed");
  assert.equal(
    await p.locator(".yardPlayback button").last().textContent(),
    "2×",
  );
  await click("Play animation");
  await p.waitForTimeout(760);
  assert.ok(
    still !== (await pixels()),
    "Forklift motion should change the canvas",
  );
  await click("Pause animation");
  await click("Reset camera");
  await click("Follow truck");
  await p.waitForTimeout(300);
  await pickTruck();
  console.log("PASS reduced motion, pause, speed, bay and cab picking");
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
  await click("Reset camera");
  const phase = await tag.getAttribute("data-phase");
  await click("View GPS map");
  await p.locator(".pin").first().waitFor();
  await click("3D depot");
  await p.waitForFunction(
    () => document.querySelector('[data-truck="DT-101"]')?.dataset.phase,
  );
  assert.equal(await tag.getAttribute("data-phase"), phase);
  assert.deepEqual(errors, []);
  console.log("PASS depot and GPS navigation");
} finally {
  await b.close();
}
