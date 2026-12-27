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
  assert.ok(!text.includes("TP-"));
  if (text.includes("Fixture only")) {
    assert.ok(!text.includes("Macro F1"));
    assert.match(text, /No trained predictions/);
    console.log("PASS fixture label");
  } else {
    await p.getByText("Run historical inference").click();
    await p.getByText(/Predicted class/).waitFor();
    assert.match(text, /5045 held-out/);
    if (text.includes("TP2")) {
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
