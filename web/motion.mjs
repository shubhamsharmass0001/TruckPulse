import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "no-preference",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const id = "DT-101";
const tag = page.locator('[data-truck="' + id + '"]');
const sim = page.getByLabel("Simulate fault on " + id);
let restore = false;
try {
  await page.goto(url);
  await click("Pause animation");
  await page.locator(".yardStats button").first().click();
  await page.locator(".yardRows button").filter({ hasText: id }).click();
  const state = await (await page.request.get(url + "/api/state")).json();
  const truck = state.fleet.find((v) => v.id === id);
  assert.ok(
    !truck.paused && !state.tickets.some((t) => t.id === id && t.active),
    "Requires DT-101 running without active faults",
  );
  await click("Change animation speed");
  await click("Play animation");
  const phases = await page.evaluate(async (id) => {
    const tag = document.querySelector('[data-truck="' + id + '"]');
    const seen = new Set(),
      start = performance.now();
    while (performance.now() - start < 38000) {
      seen.add(tag.dataset.phase);
      if (
        seen.has("Reversing") &&
        seen.has("Staging") &&
        seen.has("Loading") &&
        seen.has("Unloading") &&
        seen.has("Departing") &&
        tag.dataset.phase === "Docked"
      )
        break;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return Array.from(seen);
  }, id);
  console.log("Observed", phases);
  for (const phase of [
    "Unloading",
    "Loading",
    "Securing",
    "Departing",
    "Staging",
    "Reversing",
    "Docked",
  ])
    assert.ok(phases.includes(phase), phase);
  await click("Pause animation");
  await click("Stop following");
  await click("Reset camera");
  await click("Follow truck");
  if (process.env.LIVE_SPIKE) {
    assert.equal(truck.scenario, "Normal", "Leave existing scenarios alone");
    restore = true;
    await sim.selectOption("Spike");
    const heat = tag.locator('[data-effect="heat"]');
    await heat.waitFor();
    await page.locator(".tags").getByText("Unconfirmed").waitFor();
    console.log("Live simulator spike", await heat.innerText());
    await page.screenshot({ path: "../docs/screenshots/depot-heat.png" });
    await heat.waitFor({ state: "detached" });
    await sim.selectOption("Normal");
    await page.waitForFunction(
      () => document.querySelector("#yardScenario").value === "Normal",
    );
    restore = false;
    const final = await (await page.request.get(url + "/api/state")).json();
    assert.equal(
      final.tickets.filter((t) => t.id === id).length,
      state.tickets.filter((t) => t.id === id).length,
    );
    console.log(
      "PASS live brief spike and recovery with animation paused, no new tickets",
    );
  }
  // Exercise sustained alarms against isolated browser responses so the
  // dispatcher database and the other eleven vehicles are untouched.
  let fault = "";
  await page.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    const target = json.fleet.find((t) => t.id === id);
    const reading = target.history.at(-1);
    if (fault === "oil") reading.oil = 1;
    if (fault === "battery") reading.battery = 21.4;
    if (fault === "gps") target.gps = null;
    if (fault === "stale") reading.ts = json.now - 12;
    if (["oil", "recovery"].includes(fault))
      json.tickets.unshift({
        id,
        active: true,
        fault: "Oil pressure",
        num: 99999,
        status: "Open",
      });
    await route.fulfill({ response, json });
  });
  for (const kind of ["oil", "recovering", "battery", "gps", "stale"]) {
    fault = kind === "recovering" ? "recovery" : kind;
    await tag.locator('[data-effect="' + kind + '"]').waitFor();
    if (kind === "oil") {
      await page.waitForFunction(
        () =>
          document.querySelector('[data-truck="DT-101"]').dataset.phase ===
          "Safety stop",
      );
      await click("Play animation");
      await page.waitForTimeout(600);
      assert.equal(await tag.getAttribute("data-phase"), "Safety stop");
      await click("Pause animation");
    }
  }
  fault = "";
  await tag.locator("[data-effect]").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS full motion cycle, isolated oil, safety stop, recovery, battery, GPS and stale states",
  );
} finally {
  if (restore) await page.request.post(url + "/api/control/" + id + "/Normal");
  await browser.close();
}
