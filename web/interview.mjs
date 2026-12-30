import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const { input_sha256, ...metrics } = json("../docs/metrics.json");
assert.deepEqual(json("src/demo/metrics.json"), metrics);
const saved = json("src/demo/tp3-replay.json");
assert.equal(saved.model, metrics.model);
assert.equal(saved.cases.length, 15);
const b = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(20000);
const errors = [];
p.on("pageerror", (err) => {
  console.error(err.message);
  errors.push(err.message);
});
p.on("request", (r) => {
  if (/^\/(api|lab|stream)\b/.test(new URL(r.url()).pathname))
    errors.push(r.url());
});
p.on("websocket", (ws) => errors.push(ws.url()));
const click = (name, root = p) =>
  root.getByRole("button", { name, exact: true }).click();
const truck = (id) =>
  p.locator(".yardRows button").filter({ hasText: id }).click();
try {
  const url = process.env.URL;
  assert.equal((await p.goto(url)).status(), 200);
  await p.getByText("Live demo", { exact: true }).waitFor();
  await p.locator("canvas").waitFor();
  await p.locator('[data-truck="DT-101"]').waitFor({ state: "attached" });
  assert.equal(await p.locator("[data-truck]").count(), 12);
  await click("Watch loading bay");
  await click("Reset camera");
  await p.locator(".yardList .row button").nth(1).click();
  await truck("DT-101");
  await p.locator("#yardScenario").selectOption("Oil pressure");
  await p.locator(".yardRight .tags").getByText("Critical").waitFor();
  await click("Inspect truck");
  const dialog = p.locator("dialog");
  await click("Acknowledge", dialog);
  await dialog.getByLabel("Assignee").fill("Demo");
  await click("Assign", dialog);
  await click("Start work", dialog);
  await click("Clear fault", dialog);
  await dialog.getByText("Recovered", { exact: true }).first().waitFor();
  await click("Resolve", dialog);
  await click("Close ticket", dialog);
  await click("Close details", dialog);
  console.log("PASS depot, fault, recovery, ticket lifecycle");
  await click("Maintenance");
  await click("Replay #1");
  await p.locator(".trail").waitFor();
  await click("Inspect DT-102");
  const pdf = p.waitForEvent("download");
  await click("Workshop PDF #1", dialog);
  assert.equal((await pdf).suggestedFilename(), "DT-102-incident-1.pdf");
  await click("Close details", dialog);
  await click("Efficiency");
  await p.locator(".opsTable").getByText("DT-101").first().waitFor();
  await click("Data quality");
  await p.locator(".opsTable").getByText("DT-109").first().waitFor();
  await click("Workshop");
  await p.getByLabel("Operations vehicle").selectOption("DT-102");
  await p.getByLabel("Technician", { exact: true }).fill("Demo");
  await click("Book visit");
  await p.getByText(/Visit booked for DT-102/).waitFor();
  console.log("PASS incident trail, PDF, reports, quality and booking");
  await click("Prediction Lab");
  await p.getByText("Historical · TP3 replay").waitFor();
  for (const [index, row] of saved.cases.entries()) {
    await p.getByLabel("Replay", { exact: true }).selectOption({ index });
    await click("Replay historical prediction");
    await p
      .getByText(
        new RegExp(
          "Predicted class " + row.prediction + " .*Observed " + row.actual,
        ),
      )
      .waitFor();
    await p
      .getByText("Fault score " + row.fault_score.toFixed(3), { exact: false })
      .waitFor();
  }
  await click("Validation");
  await click("Test results");
  console.log("PASS metrics and all 15 historical results");
  await click("Simulator");
  p.once("dialog", (d) => d.accept());
  await click("Reset demo");
  await click("Maintenance");
  await p.getByText("No tickets in this view").waitFor();
  await p.reload();
  await truck("DT-102");
  await p.locator(".yardRight .tags").getByText("Critical").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".compactActions select").waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("PASS reload, mobile layout, no private service calls");
} catch (err) {
  console.log((await p.locator("body").innerText()).slice(0, 480));
  throw err;
} finally {
  await b.close();
}
