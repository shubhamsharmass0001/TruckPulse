// Timed browser rehearsal. Never target the operator's running database.
import { chromium } from "playwright";
import assert from "node:assert/strict";
assert.equal(process.env.DISPOSABLE, "1");
const url = process.env.URL || "http://127.0.0.1:5173";
const json = async (path) => (await fetch(url + path)).json();
assert.equal((await json("/lab/metadata")).mode, "Fixture only");
const id = "DT-107";
const state = await json("/api/state");
const vehicle = state.fleet.find((v) => v.id === id);
assert.ok(vehicle.paired && !vehicle.paused && vehicle.scenario === "Normal");
assert.ok(!state.tickets.some((t) => t.id === id && t.status !== "Closed"));
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(15000);
const dialog = p.getByRole("dialog");
const click = (name) =>
  dialog.getByRole("button", { name, exact: true }).click();
let injected = false;
try {
  await p.goto(url);
  await p.getByRole("button", { name: "Fleet overview", exact: true }).click();
  const pin = p.locator('.pin[title="DT-107"]');
  await pin.waitFor();
  const start = performance.now();
  const elapsed = () => (performance.now() - start) / 1000;
  const at = (s) => p.waitForTimeout(Math.max(0, (s - elapsed()) * 1000));
  function verifyBefore(deadline, action) {
    console.log(elapsed().toFixed(1), action);
    assert.ok(elapsed() <= deadline, "Exceeded " + deadline + " s");
  }
  await p.getByLabel("Search vehicles").fill(id);
  await pin.click();
  assert.match(await dialog.innerText(), /Simulated telemetry/);
  await click("Inspect Cooling");
  verifyBefore(20, "DT-107 selected");
  await at(20);
  await dialog
    .getByLabel("Scenario " + id, { exact: true })
    .selectOption("Overheating");
  injected = true;
  await dialog
    .locator(".evidence")
    .getByText(/Active for/)
    .waitFor();
  assert.match(await dialog.locator(".evidence").innerText(), /105 °C/);
  verifyBefore(45, "Persistent heat confirmed with threshold and duration");
  await at(45);
  await click("Acknowledge");
  await dialog.getByLabel("Assignee").fill("Asha Rao");
  await click("Assign");
  await dialog.getByText("Assigned · Asha Rao", { exact: true }).waitFor();
  verifyBefore(70, "Assignment visible");
  await at(70);
  await click("Clear fault");
  await dialog
    .locator(".evidence")
    .getByText(/Recovered/)
    .waitFor();
  injected = false;
  const ticket = (await json("/api/state")).tickets.find(
    (t) => t.id === id && t.status === "Assigned",
  );
  assert.ok(ticket && !ticket.active && ticket.owner === "Asha Rao");
  await click("Replay #" + ticket.num);
  const trail = p.locator(".historyLog");
  await trail
    .getByText(/Recovered/)
    .first()
    .waitFor();
  await trail.scrollIntoViewIfNeeded();
  for (const event of ["Overheating", "Acknowledged", "Assigned", "Recovered"])
    assert.ok((await trail.innerText()).includes(event), event);
  verifyBefore(90, "PASS recovery and audit #" + ticket.num);
  await p.screenshot({
    path: "../docs/screenshots/rehearsal.png",
    fullPage: true,
  });
} finally {
  if (injected)
    await fetch(url + "/api/control/" + id + "/Normal", { method: "POST" });
  await browser.close();
}
