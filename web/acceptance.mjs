// Opt-in rehearsal on the isolated fixture stack only.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.URL || "http://127.0.0.1:5173";
const state = async () => (await fetch(url + "/api/state")).json();
const id = "DT-107";
const control = async (s) =>
  assert.equal(
    (
      await fetch(url + "/api/control/" + id + "/" + encodeURIComponent(s), {
        method: "POST",
      })
    ).status,
    200,
  );
const unit = async () => (await state()).fleet.find((r) => r.id === id);
const wait = async (check) => {
  for (let n = 0; n < 35; n++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 850));
  }
  throw Error("Condition never reached: " + check);
};
assert.equal(process.env.DISPOSABLE, "1");
assert.equal(
  (await (await fetch(url + "/lab/metadata")).json()).mode,
  "Fixture only",
);
assert.equal((await unit()).scenario, "Normal");
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(22000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(url);
  await click("Operations");
  await click("Data quality");
  const row = p.locator(".opsTable tbody tr").filter({ hasText: id });
  await row.getByText("Freeze coolant").click();
  await row.getByText("Coolant frozen").waitFor();
  await row.getByText("Restore input").click();
  await row.getByText("Fresh").waitFor();
  console.log("PASS DT-107 frozen sensor detection and recovery");
  await control("GPS loss");
  await row.getByText("GPS gap").waitFor();
  const sample = await unit();
  await p.waitForTimeout(3500);
  const later = await unit();
  assert.deepEqual(later.gps, sample.gps);
  assert.ok(later.history.at(-1).ts > sample.history.at(-1).ts);
  await control("Normal");
  await wait(async () => (await unit()).gps.ts > sample.gps.ts);
  assert.equal((await state()).fleet.filter((t) => t.id === id).length, 1);
  console.log("PASS GPS frozen independently, restored without duplication");
  await click("Simulator");
  await p
    .getByLabel("Scenario " + id, { exact: true })
    .selectOption("Overheating");
  const heat = async () =>
    (await state()).tickets.find(
      (t) => t.id === id && t.fault === "Overheating" && t.status !== "Closed",
    );
  await wait(async () => (await heat())?.active);
  const n = (await heat()).num;
  await click("Operations");
  await click("Workshop");
  await p.getByLabel("Operations vehicle").selectOption(id);
  await p.locator(".task").nth(1).waitFor();
  assert.equal(await p.locator(".task").count(), 2);
  await p.getByLabel("Technician", { exact: true }).fill("Asha Rao");
  await click("Book visit");
  await p.getByText(/Visit booked for/).waitFor();
  assert.equal((await heat()).owner, "Asha Rao");
  assert.equal(
    (await state()).visits.find((v) => v.tasks.includes(n)).tasks.length,
    2,
  );
  await control("Normal");
  await wait(async () => !(await heat()).active);
  assert.equal((await heat()).status, "Assigned");
  await click("Shift handover");
  await p
    .locator(".shiftItem")
    .filter({ hasText: "#" + n + " ·" })
    .click();
  await p.locator(".trail").waitFor();
  assert.equal(await p.getByLabel("Choose incident").inputValue(), String(n));
  const timeline = await p.locator(".historyLog").innerText();
  assert.match(timeline, /Visit booked/);
  assert.match(timeline, /Recovered/);
  console.log(
    "PASS workshop grouped two incidents, recovery stayed open, shift link #" +
      n,
  );
} finally {
  await control("Normal");
  await browser.close();
}
