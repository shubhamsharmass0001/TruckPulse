import { chromium } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await b.newPage();
await p.goto("http://127.0.0.1:5173");
await p.getByRole("button", { name: "Fleet overview", exact: true }).click();
const pin = p.locator('.pin[title="DT-101"]');
const pos = () => pin.evaluate((el) => el.style.transform);
await pin.waitFor();
const restart = () => {
  const child = spawn("bash", ["scripts/service", "tracker"], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
};
process.kill(Number(readFileSync(".local/tracker.pid")));
try {
  await p.waitForTimeout(4000);
  const first = await pos();
  await p.waitForTimeout(10500);
  assert.equal(await pos(), first);
  assert.ok(
    await p
      .locator("tbody")
      .innerText()
      .then((t) => t.includes("GPS stale")),
  );
  console.log("Stopped Traccar: stale, frozen", first);
} finally {
  restart();
}
await p.waitForFunction(
  () => document.querySelector("tbody tr")?.innerText.includes("km/h"),
  null,
  { timeout: 60000 },
);
console.log("Live after restart", await pos());
await b.close();
