import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const url = process.env.URL || "http://127.0.0.1:5173";
const errors = [];
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 140));
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const close = () => p.keyboard.press("Escape");
  const snap = (name) =>
    p.screenshot({ path: "../docs/screenshots/" + name + ".png" });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(url);
  await p.getByRole("button", { name: "Fleet overview", exact: true }).click();
  await p.locator(".pin").first().waitFor();
  await p.getByText("Connected").waitFor();
  await p.waitForTimeout(3500);
  assert.equal(await p.locator("tbody tr").count(), 12);
  assert.equal(await p.locator(".pin").count(), 12);
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(600);
    await click("Fit fleet");
    await p.waitForTimeout(1500);
    await p.evaluate(() => scrollTo(0, 0));
    await snap("fleet-" + width);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("PASS viewport", width);
  }
  await click("Menu");
  await click("Simulator");
  await p.locator(".entry").first().getByText("Inspect").click();
  assert.equal(await p.locator("dialog").evaluate((d) => d.offsetWidth), 390);
  await close();
  await click("Menu");
  await click("Fleet overview");
  await p.setViewportSize({ width: 1440, height: 900 });
  await click("Fit fleet");
  await p.waitForTimeout(1000);
  await p.locator('.pin[title="TP-101"]').click();
  assert.match(await p.locator("dialog").innerText(), /TP-101/);
  await close();
  assert.match(await p.locator("tbody .picked").innerText(), /TP-101/);
  await p.locator(".queue .scroll button").first().click();
  await p.waitForTimeout(500);
  await snap("detail");
  await click("Close details");
  const search = p.getByLabel("Search vehicles");
  await search.fill("no-match");
  await p.getByText("No matching vehicles").waitFor();
  await search.fill("Hebbal");
  assert.equal(await p.locator("tbody tr").count(), 1);
  await p.locator("td button").first().focus();
  await p.keyboard.press("Enter");
  await close();
  await click("View maintenance");
  await p.getByLabel("Ticket status").selectOption("Closed");
  await p.getByLabel("Ticket status").selectOption("All");
  await p.locator(".entry").first().click();
  await close();
  await click("Fleet overview");
  assert.equal(await search.inputValue(), "Hebbal");
  await search.clear();
  for (const card of [1, 2, 3, 0])
    await p.locator(".cards button").nth(card).click();
  for (const header of await p.locator("th button").all()) await header.click();
  await click("Simulator");
  const row = p.locator(".entry").first();
  await row.getByText("Pause", { exact: true }).click();
  await row.getByText("Resume", { exact: true }).click();
  await row.getByText("Pause", { exact: true }).waitFor();
  if (process.env.WORKFLOW) {
    await row.locator("select").selectOption("Oil pressure");
    await row.getByText("Critical").waitFor();
    await row.getByText("Inspect").click();
    await click("Acknowledge");
    await p.getByLabel("Assignee").fill("Asha Rao");
    await click("Assign");
    await click("Start work");
    await button("Resolve").waitFor();
    await p.locator("dialog").getByText("Clear fault").click();
    await p.getByText("Recovered", { exact: true }).first().waitFor();
    await click("Resolve");
    await click("Close ticket");
    await p
      .getByText(/Closed/)
      .first()
      .waitFor();
    await close();
  }
  console.log("PASS navigation, selection, filters, keyboard and controls");
  await p.route("**/tile.openstreetmap.org/**", (r) => r.abort());
  await p.route("**/lab/metadata", (r) =>
    r.fulfill({ status: 503, body: "offline" }),
  );
  await click("Prediction Lab");
  await click("Retry");
  await p.getByText("Prediction service unavailable").waitFor();
  await click("Fleet overview");
  await p.getByText("Offline schematic").waitFor();
  await p.locator(".pin").first().waitFor();
  await p.route("**/api/state", (r) => r.fulfill({ status: 503 }));
  await p.getByText("Reconnecting").waitFor();
  await p.unroute("**/api/state");
  await p.getByText("Connected").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS missing tiles, ML and API errors, recovery");
} finally {
  await browser.close();
}
