import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(process.env.URL || "http://127.0.0.1:5173");
  await p.getByText("Prediction Lab", { exact: true }).click();
  await p.getByLabel("Replay").selectOption({ index: 1 });
  const panel = p.locator(".lab");
  const text = await panel.innerText();
  assert.ok(!/(TP|DT)-[0-9]/.test(text));
  if (text.includes("Fixture only")) {
    assert.ok(!text.includes("Macro F1"));
    assert.match(text, /No trained predictions/);
    console.log("PASS fixture label");
  } else {
    await p.getByText("Run historical inference").click();
    await p.getByText(/Predicted class/).waitFor();
    assert.match(text, /5045 historical test/);
    if (text.includes("TP3")) {
      const meta = await (
        await p.request.get(new URL("/lab/metadata", p.url()).href)
      ).json();
      const previous = meta.validation.find(
        (r) => r.name === "random_forest" && r.threshold === 0.65,
      );
      const table = panel.locator(".comparisonPanel");
      const rows = table.locator("tbody tr");
      assert.match(await panel.innerText(), /TP2 predicted class/);
      assert.match(await panel.innerText(), /Rate CatBoost/);
      assert.match(await panel.innerText(), /Research use only/);
      for (const split of ["validation", "test"]) {
        const button = table.getByRole("button", {
          name: split === "test" ? "Test results" : "Validation",
          exact: true,
        });
        await button.click();
        assert.equal(await button.getAttribute("aria-pressed"), "true");
        const expected = [
          ...(split === "test"
            ? [meta.metrics[meta.selection.name], meta.prior]
            : [meta.selection, previous]),
          ...meta.benchmark.map((r) => r[split]),
        ];
        assert.equal(await rows.count(), 7);
        for (const [i, entry] of expected.entries()) {
          const cells = await rows.nth(i).locator("td").allInnerTexts();
          assert.deepEqual(cells.slice(2), [
            entry.false_alarms.toLocaleString("en-US"),
            String(entry.missed),
            (entry.recall * 100).toFixed(2) + "%",
            entry.macro_f1.toFixed(4),
            entry.challenge_cost_mean.toFixed(3),
          ]);
        }
      }
      console.log(
        "PASS seven policies on validation and test, replay explanation and warning",
      );
    }
    if (text.includes("TP2") || text.includes("TP3")) {
      await panel.locator("summary").click();
      await p.getByText(/· Selected/).waitFor();
      for (const label of [
        "Random forest",
        "Logistic regression",
        "Two-stage CatBoost",
        "CatBoost",
        "Reactive proxy",
      ]) {
        assert.ok((await panel.locator("details").innerText()).includes(label));
      }
      assert.match(await panel.innerText(), /False alarms/);
      assert.match(await panel.innerText(), /Missed failures/);
      console.log("PASS validation table and alarm counts");
    }
    await p.screenshot({ path: "../docs/screenshots/lab.png", fullPage: true });
    console.log(
      "PASS trained replay",
      await p.getByText(/Predicted class/).innerText(),
    );
  }
} finally {
  await browser.close();
}
