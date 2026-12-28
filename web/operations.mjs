import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const url = process.env.URL || "http://127.0.0.1:5173";
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(20000);
const errors = [];
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const snap = (name) =>
  p.screenshot({
    path: "../docs/screenshots/" + name + ".png",
    fullPage: true,
  });
const choose = (name, id) =>
  p.getByRole("combobox", { name, exact: true }).selectOption(id);
const state = async () => (await p.request.get(url + "/api/state")).json();
const pause = (ms) => p.waitForTimeout(ms);
const getFile = async (name, path) => {
  const done = p.waitForEvent("download");
  await click(name);
  const f = await done;
  await f.saveAs(path);
  return f.suggestedFilename();
};
async function widths(name) {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await pause(280);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + width,
    );
    if (name === "replay" || width === 1440) await snap(name + "-" + width);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
}
try {
  await mkdir("../.local/tmp/pdfs", { recursive: true });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.goto(url);
  await click("Operations");
  await p.locator(".trail").waitFor();
  await p.getByLabel("Replay time").focus();
  await p.keyboard.press("Home");
  await click("Play replay");
  await pause(450);
  await click("Pause replay");
  await click("Efficiency");
  await p.locator(".opsTable").waitFor();
  // Use completed minutes to avoid reading a half-arrived GPS/engine pair.
  const now = (await state()).now;
  const ist = (t) => new Date((t + 19800) * 1000).toISOString();
  if (ist(now).slice(0, 10) === ist(now - 180).slice(0, 10)) {
    const times = p.locator('.opsControls input[type="time"]');
    await times.first().fill(ist(now - 180).slice(11, 16));
    await times.last().fill(ist(now).slice(11, 16));
  }
  await choose("Vehicle", "TP-102");
  await p.waitForFunction(
    () => document.querySelectorAll(".opsTable tbody tr").length === 1,
  );
  await getFile("Export CSV", "../.local/efficiency.csv");
  const csv = await readFile("../.local/efficiency.csv", "utf-8");
  assert.match(csv, /L\/100 km/);
  assert.match(csv, /TP-102/);
  assert.doesNotMatch(csv, /TP-103/);
  assert.match(csv, /IST/);
  assert.match(csv, /Traccar/);
  if (ist(now).slice(0, 10) === ist(now - 180).slice(0, 10)) {
    assert.ok(
      csv.includes(
        ist(now - 180)
          .slice(0, 16)
          .replace("T", " "),
      ),
    );
    assert.ok(csv.includes(ist(now).slice(0, 16).replace("T", " ")));
  }
  await choose("Vehicle", "");
  await p.waitForFunction(
    () => document.querySelectorAll(".opsTable tbody tr").length === 12,
  );
  await widths("efficiency");
  console.log("PASS trip scrubber, CSV filters, units, source and timezone");
  await click("Data quality");
  await p.locator(".opsTable tr").last().waitFor();
  await p.getByText("Freeze coolant", { exact: true }).first().waitFor();
  await widths("quality");
  await click("Incidents");
  const ticket =
    (await state()).tickets.find((t) => t.fault === "Overheating") ??
    (await state()).tickets[0];
  assert.ok(ticket, "At least one saved incident is required");
  await choose("Operations vehicle", ticket.id);
  await choose("Choose incident", String(ticket.num));
  await p.locator(".trail").waitFor();
  await widths("replay");
  const name = await getFile("Workshop PDF", "../.local/tmp/pdfs/workshop.pdf");
  assert.equal(name, ticket.id + "-incident-" + ticket.num + ".pdf");
  const pdf = await PDFDocument.load(
    await readFile("../.local/tmp/pdfs/workshop.pdf"),
  );
  assert.equal(pdf.getPageCount(), 1);
  await click("Inspect " + ticket.id);
  await click("Inspect Battery");
  assert.match(await p.locator(".evidence").innerText(), /23 V/);
  await p.screenshot({ path: "../docs/screenshots/component.png" });
  await click("Close details");
  console.log(
    "PASS replay, one-page PDF, component selection and all three widths",
  );
  await click("Workshop");
  await widths("workshop");
  await click("Shift handover");
  await widths("shift");
  const items = await p.locator(".shiftItem b").allTextContents();
  assert.equal(items.length, new Set(items).size);
  if (items.length) {
    await p.locator(".shiftItem").first().click();
    await p.locator(".trail").waitFor();
    assert.ok(
      items[0].startsWith(
        "#" + (await p.getByLabel("Choose incident").inputValue()) + " ",
      ),
    );
  }
  await click("Prediction Lab");
  await p.getByLabel("Replay", { exact: true }).waitFor();
  if (await p.getByText("Fixture only", { exact: true }).count())
    assert.equal(await p.locator(".estimates").count(), 0);
  else {
    const old = await p.locator(".bench").innerText();
    const before = await p.locator(".estimates strong").allInnerTexts();
    assert.equal(before.length, 2);
    await p.getByLabel("Missed failure cost (₹)").fill("100");
    assert.notDeepEqual(
      await p.locator(".estimates strong").allInnerTexts(),
      before,
    );
    assert.equal(old, await p.locator(".bench").innerText());
    await snap("validation-costs");
  }
  console.log(
    "PASS planning layout, shift links, historical separation and available cost controls",
  );
  // Fixture only in this browser. Exercise an unusually long route on a phone.
  await p.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.fleet[0].route =
      "Electronic City intermodal freight terminal and receiving warehouse".repeat(
        2,
      );
    await route.fulfill({ response, json });
  });
  await p.reload();
  await click("Operations");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".trail").waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Inspect TP-101");
  await p.locator('dialog [aria-label="Inspect Oil"]').focus();
  await p.keyboard.press("Enter");
  assert.match(await p.locator(".evidence").innerText(), /1.5 bar/);
  await p.keyboard.press("Escape");
  console.log("PASS mobile long name and keyboard diagram");
  assert.deepEqual(errors, []);
} catch (e) {
  await p.screenshot({ path: "../.local/ops-error.png" });
  throw e;
} finally {
  await browser.close();
}
