import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:5173";
const browser = await chromium.launch({ executablePath: process.env.BROWSER });
const p = await browser.newPage();
let frames = 0;
p.on("websocket", (ws) => ws.on("framereceived", () => frames++));
const control = (action) =>
  fetch(url + "/api/control/TP-112/" + action, { method: "POST" });
try {
  await control("Pause");
  await p.goto(url);
  await p.getByRole("button", { name: "Fleet overview", exact: true }).click();
  const pin = p.locator('.pin[title="TP-112"]');
  await pin.waitFor();
  await p.waitForTimeout(2500);
  const before = frames;
  const ts = Math.floor(Date.now() / 1000);
  const gps =
    "http://127.0.0.1:15055/?id=TP-112&lat=12.99123&lon=77.67891&speed=20&timestamp=" +
    ts;
  assert.ok((await fetch(gps)).ok);
  const sample = async () =>
    (await (await fetch(url + "/api/state")).json()).fleet.at(-1).gps;
  await p.waitForTimeout(2500);
  const data = await sample();
  assert.equal(data.ts, ts);
  assert.equal(data.lat, 12.99123);
  assert.ok(Math.abs(data.speed - 37.04) < 0.001);
  assert.ok(frames > before);
  await pin.click();
  const text = await p.locator("dialog").innerText();
  assert.match(text, /12.99123°, 77.67891°/);
  assert.match(text, /37.0 km\/h/);
  const body = {
    device: { uniqueId: "TP-112" },
    position: { latitude: 13, longitude: 77, valid: true, speed: 1 },
  };
  async function post(sec, key) {
    body.position.fixTime = new Date(sec * 1000).toISOString();
    return (
      await fetch("http://127.0.0.1:18081/internal/gps", {
        method: "POST",
        headers: { "X-Token": key, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
    ).status;
  }
  assert.equal(await post(ts, "bad"), 401);
  assert.equal(await post(ts, process.env.TOKEN), 200);
  assert.equal(await post(ts - 1, process.env.TOKEN), 200);
  assert.deepEqual(await sample(), data);
  console.log("TP-112/" + ts, data, "PASS websocket frames", frames - before);
} finally {
  await control("Resume");
  await browser.close();
}
