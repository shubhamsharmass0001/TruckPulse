// Exercise each main screen at the three sizes from the portfolio brief.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import axe from "axe-core";

const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const url = process.env.URL || "http://127.0.0.1:5173";
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
];
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(12000);
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const findings = new Set();
const errors = [];
let scans = 0;
p.on("pageerror", (e) => errors.push(e.message));

async function inspect(view) {
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(240);
    const result = await p.evaluate(async () => {
      await document.fonts.ready;
      const { violations, incomplete } = await window.axe.run(document, {
        runOnly: {
          type: "rule",
          values: [
            "button-name",
            "aria-command-name",
            "color-contrast",
            "label",
            "select-name",
          ],
        },
        resultTypes: ["violations", "incomplete"],
      });
      const format = (rules) =>
        rules.flatMap((rule) =>
          rule.nodes.map((n) => [rule.id, n.target[0], n.failureSummary]),
        );
      return {
        fail: format(violations),
        manual: format(incomplete),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    if (result.overflow > 0) findings.add(view + " overflow at " + width);
    for (const [rule, target, detail] of result.fail)
      findings.add([view, rule, target, detail].join(" "));
    if (process.env.VERBOSE && result.manual.length)
      console.log("REVIEW", view, width, JSON.stringify(result.manual));
    scans++;
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  console.log("Checked", view, findings.size);
}
try {
  await p.goto(url);
  await p.addScriptTag({ content: axe.source });
  await p.locator(".yardRows button").first().waitFor();
  await inspect("Depot");
  await click("Fleet overview");
  await p.locator(".pin").first().waitFor();
  await inspect("Fleet");
  await p.getByLabel("Search vehicles").fill("missing-truck");
  await p.getByText("No matching vehicles").waitFor();
  await inspect("Empty search");
  await p.getByLabel("Search vehicles").clear();
  await click("Maintenance");
  await p.locator(".maintenanceRow .entry").first().waitFor();
  await inspect("Maintenance");
  await p.locator(".maintenanceRow .entry").first().click();
  await inspect("Diagnostics");
  await p.keyboard.press("Escape");
  await click("Operations");
  await p.locator(".trail").waitFor();
  await inspect("Trips");
  await click("Incidents");
  await p.locator(".trail").waitFor();
  await inspect("Incidents");
  for (const name of [
    "Efficiency",
    "Data quality",
    "Workshop",
    "Shift handover",
  ]) {
    await click(name);
    await p
      .locator(
        name === "Workshop"
          ? ".vehicleChips button"
          : name === "Shift handover"
            ? ".shiftItem"
            : ".opsTable td",
      )
      .first()
      .waitFor();
    await inspect(name);
  }
  await click("Simulator");
  await inspect("Simulator");
  await click("Prediction Lab");
  await p.getByLabel("Replay", { exact: true }).waitFor();
  if (await p.locator(".lab summary").count())
    await p.locator(".lab summary").click();
  await inspect("Prediction Lab");
  for (const item of findings) console.error(item);
  assert.deepEqual(errors, []);
  assert.equal(findings.size, 0);
  console.log("PASS", scans, "screen and viewport combinations");
} finally {
  await browser.close();
}
