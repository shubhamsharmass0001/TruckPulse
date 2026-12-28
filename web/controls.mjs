// Exercise actual mutations only against a disposable, loopback fixture fleet.
// Run last. This suite intentionally resets the fixture vehicles.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.URL;
assert.equal(process.env.DISPOSABLE, "1");
assert.match(url || "", /^http:\/\/127\.0\.0\.1:\d+$/);
const json = async (path) => (await fetch(url + path)).json();
assert.equal((await json("/lab/metadata")).mode, "Fixture only");
const fleet = await json("/api/state");
assert.equal(fleet.fleet.length, 12);
assert.ok(
  fleet.tickets.every(
    (t) =>
      ["TP-102", "TP-106", "TP-109"].includes(t.id) &&
      !t.owner &&
      t.status === "Open",
  ),
  "Run only on freshly seeded test data",
);
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(15000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const button = (name, root = p) =>
  root.getByRole("button", { name, exact: true });
const click = (name, root) => button(name, root).click();
const dialog = p.getByRole("dialog");
const close = () => click("Close details", dialog);
const select = async (id) =>
  p.getByLabel("Operations vehicle").selectOption(id);
const heading = async (name) =>
  p.locator(".opsTitle h1").getByText(name, { exact: true }).waitFor();
const keyboard = async (target) => {
  await target.focus();
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Tab");
  assert.ok(
    await target.evaluate(
      (el) =>
        el === document.activeElement &&
        getComputedStyle(el).outlineStyle !== "none",
    ),
    "keyboard focus",
  );
  await p.keyboard.press("Enter");
};
async function confirmId(id) {
  await dialog.locator("h2").filter({ hasText: id }).waitFor();
}
const inspect = async (id) => {
  await p
    .locator(".entry")
    .filter({ hasText: id })
    .getByText("Inspect", { exact: true })
    .click();
  await confirmId(id);
};
try {
  await p.goto(url);
  await p.locator(".yardRows button").first().waitFor();
  for (const n of [1, 2, 3, 0]) {
    const stat = p.locator(".yardStats button").nth(n);
    await stat.click();
    assert.equal(await stat.getAttribute("aria-pressed"), "true");
  }
  for (const n of [0, 2, 1]) {
    const tab = p.locator(".yardList .row button").nth(n);
    await tab.click();
    assert.match(await tab.getAttribute("class"), /on/);
  }
  for (const { id } of fleet.fleet) {
    await p.locator(".yardRows button").filter({ hasText: id }).click();
    await p.locator(".unitHeading").filter({ hasText: id }).waitFor();
  }
  await click("Stop following");
  await click("Bay camera");
  await p.locator(".yardRows button").filter({ hasText: "TP-102" }).click();
  await click("View ticket");
  await confirmId("TP-102");
  await close();
  await p.locator(".yardRows button").filter({ hasText: "TP-101" }).click();
  await click("Simulator", p.locator(".yardBottom"));
  await inspect("TP-101");
  await click("Pause", dialog);
  await button("Resume", dialog).waitFor();
  await close();
  await click("TruckPulse home");
  await click("Resume", p.locator(".yardScenario"));
  await button("Resume", p.locator(".yardScenario")).waitFor({
    state: "hidden",
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".compactActions button").click();
  await confirmId("TP-101");
  await close();
  await click("Menu");
  await button("Close navigation").click({ position: { x: 350, y: 350 } });
  await p.locator("aside").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1440, height: 900 });
  console.log(
    "PASS depot filters, tabs, 12 vehicles, camera, work links, resume and mobile navigation",
  );

  await click("Fleet overview");
  await p.locator(".pin").first().waitFor();
  await click("Stale data only");
  assert.equal(
    await button("Stale data only").getAttribute("aria-pressed"),
    "true",
  );
  await click("Stale data only");
  for (const op of [".leaflet-control-zoom-in", ".leaflet-control-zoom-out"]) {
    await p.locator(op).click();
    await p.waitForTimeout(400);
  }
  await click("Fit fleet");
  for (const { id } of fleet.fleet) {
    await p.getByLabel("Search vehicles").fill(id);
    await p.locator('.pin[title="' + id + '"]').click();
    await confirmId(id);
    await close();
    await keyboard(p.locator("tbody button").first());
    await confirmId(id);
    await p.keyboard.press("Escape");
  }
  await p.getByLabel("Search vehicles").clear();
  for (const link of ["Trip history", "Efficiency reports", "Data quality"]) {
    await click(link);
    await heading(
      link.split(" ")[0] === "Trip" ? "Trips" : link.replace(" reports", ""),
    );
    await click("Fleet overview");
  }
  await click("View maintenance");
  for (const name of ["Plan workshop", "Shift handover"]) {
    await click(name);
    await heading(name === "Plan workshop" ? "Workshop" : name);
    await click("Maintenance");
  }
  const ticket = fleet.tickets.find((t) => t.id === "TP-102");
  const num = ticket.num;
  await click("Replay #" + num);
  await p.locator(".trail").waitFor();
  assert.equal(await p.getByLabel("Choose incident").inputValue(), String(num));
  await click("Refresh");
  await p.locator(".historyLog button").first().waitFor();
  for (const b of await p.locator(".historyLog button").all()) {
    const when = await b.locator("time").textContent();
    await b.click();
    assert.ok((await p.locator(".opsLead h2").innerText()).includes(when));
  }
  await p.locator(".ops details summary").click();
  assert.ok(await p.locator(".ops details[open] p").count());
  await click("Inspect TP-102");
  for (const [i, name] of ["Cooling", "Oil", "Battery", "GPS"].entries()) {
    await dialog.locator(".componentTabs button").nth(i).click();
    await keyboard(button("Inspect " + name, dialog));
    assert.ok((await dialog.locator(".evidence").innerText()).includes(name));
  }
  const file = p.waitForEvent("download");
  await click("Workshop PDF #" + num, dialog);
  assert.equal(
    (await file).suggestedFilename(),
    "TP-102-incident-" + num + ".pdf",
  );
  await click("Incident replay", dialog);
  await click("Inspect TP-102");
  await click("Trip history", dialog);
  await heading("Trips");
  await click("Refresh");
  await p.locator(".trail").waitFor();
  await click("Inspect TP-102");
  await click("Plan visit", dialog);
  await heading("Workshop");
  console.log(
    "PASS map and table selection, shortcuts, keyboard, timeline, diagram, export and detail links",
  );

  for (const name of ["Efficiency", "Data quality"]) {
    await click(name);
    if (name === "Efficiency") await click("Refresh");
    for (const { id } of fleet.fleet) {
      await click(id, p.locator(".opsTable"));
      await confirmId(id);
      await close();
    }
  }
  const quality = p.locator(".opsTable tr").filter({ hasText: "TP-107" });
  await click("Freeze coolant", quality);
  await button("Restore input", quality).waitFor();
  await click("Restore input", quality);
  await button("Freeze coolant", quality).waitFor();
  await click("Workshop");
  for (const chip of await p.locator(".vehicleChips button").all()) {
    const id = (await chip.innerText()).split(" ")[0];
    await chip.click();
    assert.equal(await p.getByLabel("Operations vehicle").inputValue(), id);
  }
  await select("TP-102");
  await p.locator(".task button").first().click();
  await heading("Incidents");
  await click("Workshop");
  await p.getByLabel("Technician", { exact: true }).fill("Test technician");
  await click("Book visit");
  await p.getByText(/Visit booked for TP-102/).waitFor();
  await click("#" + num);
  await heading("Incidents");
  await click("Shift handover");
  for (const item of await p.locator(".shiftItem b").allTextContents()) {
    const n = item.split(" ")[0].slice(1);
    await p
      .locator(".shiftItem")
      .filter({ hasText: "#" + n + " ·" })
      .click();
    assert.equal(await p.getByLabel("Choose incident").inputValue(), n);
    await click("Shift handover");
  }
  console.log(
    "PASS report and quality rows, freeze/restore, job selection, booking and handover links",
  );

  await click("Simulator");
  await inspect("TP-101");
  await dialog.getByLabel("Scenario TP-101").selectOption("Oil pressure");
  await click("Acknowledge", dialog);
  const old = (await json("/api/state")).tickets.find(
    (t) => t.id === "TP-101" && t.fault === "Oil pressure",
  ).num;
  await dialog.getByLabel("Assignee").fill("Fixture operator");
  await click("Assign", dialog);
  await click("Start work", dialog);
  await button("Resolve", dialog).waitFor();
  await click("Clear fault", dialog);
  await dialog
    .getByText("Recovered", { exact: true })
    .first()
    .waitFor({ timeout: 25000 });
  await click("Resolve", dialog);
  await click("Close ticket", dialog);
  await dialog.getByText("#" + old + " · Closed", { exact: true }).waitFor();
  await click("Replay Oil pressure", dialog);
  await click("Prior #" + old, dialog);
  assert.equal(await p.getByLabel("Choose incident").inputValue(), String(old));
  await click("Maintenance");
  await p
    .locator(".maintenanceRow")
    .filter({ hasText: "TP-101" })
    .getByText(/Replay #/)
    .click();
  await click("Prior incident #" + old);
  assert.equal(await p.getByLabel("Choose incident").inputValue(), String(old));
  await click("Simulator");
  p.once("dialog", (d) => d.dismiss());
  await click("Reset demo");
  assert.ok((await json("/api/state")).tickets.length);
  p.once("dialog", (d) => d.accept());
  const reset = p.waitForResponse(
    (r) => r.url() === url + "/api/reset" && r.request().method() === "POST",
  );
  await click("Reset demo");
  assert.ok((await reset).ok());
  assert.equal((await json("/api/state")).tickets.length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS ticket lifecycle, scenario replay, both predecessor links and reset confirmation",
  );
} catch (e) {
  await p.screenshot({ path: "../.local/control-failure.png" });
  throw e;
} finally {
  await browser.close();
}
