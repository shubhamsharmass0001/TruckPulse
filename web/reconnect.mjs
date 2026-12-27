import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
const b = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await b.newPage();
let sockets = 0;
p.on("websocket", (s) => {
  sockets++;
  s.on("close", () => sockets--);
});
async function outage(name, verify) {
  const pid = Number(readFileSync(".local/" + name + ".pid"));
  process.kill(pid);
  try {
    await p.waitForTimeout(2500);
    await verify();
  } finally {
    const service = spawn("bash", ["scripts/service", name], {
      detached: true,
      stdio: "ignore",
    });
    service.unref();
  }
}
try {
  await p.goto("http://127.0.0.1:5173");
  await p.getByText("Connected").waitFor();
  await outage("ml", async () => {
    await p.getByText("Prediction Lab", { exact: true }).click();
    await p.getByText("Retry").waitFor();
    await p.getByText("Fleet overview", { exact: true }).click();
    assert.equal(await p.locator("tbody tr").count(), 12);
  });
  await outage("api", () => p.getByText("Reconnecting").waitFor());
  await p.getByText("Connected").waitFor();
  await p.waitForTimeout(3500);
  assert.equal(sockets, 1);
  await p.getByText("Prediction Lab", { exact: true }).click();
  await p.getByLabel("Replay").waitFor();
  console.log("PASS actual ML and Spring restart, one socket");
} finally {
  await b.close();
}
