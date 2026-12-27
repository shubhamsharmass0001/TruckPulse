import { test } from "node:test";
import assert from "node:assert/strict";
import { bays, cycle, pose, pad, indicators, hold } from "./src/yardMotion.ts";
import { enrich } from "./src/domain.ts";

const near = (a, b) =>
  assert.ok(Math.abs(a - b) < 0.0001, a + " differs from " + b);
const samePoint = (a, b) => {
  near(a.x, b.x);
  near(a.z, b.z);
  near(a.y, b.y);
};
test("Truck clears the dock with the shutter down and forks clear", () => {
  const lanes = bays.slice().sort((a, b) => a - b);
  for (let i = 1; i < lanes.length; i++)
    assert.ok(lanes[i] - lanes[i - 1] >= 8);
  for (let j = 0; j < cycle * 100; j++) {
    const { truck, lift } = pose(0, j / 100);
    if (truck.z > 0) {
      near(truck.door, 0);
      assert.ok(lift.z < -11);
    }
    if (lift.z > -9.5) {
      near(truck.z, 0);
      near(truck.door, 1);
    }
  }
  near(pose(0, 28).truck.z, 31);
  assert.ok(pose(0, 24.5).truck.yaw > 0);
  near(pose(0, 35.9).truck.z, 0);
});
test("Forks take the inbound pallet off the deck and return with the other pallet", () => {
  const at = (t) => pose(-4, t);
  samePoint(at(0).palletA, at(3).palletA);
  assert.ok(at(4).palletA.y > at(0).palletA.y);
  samePoint(at(9.3).palletA, { ...pad(-4, 1), y: 0.08 });
  samePoint(at(12.6).palletB, { ...pad(-4, -1), y: 0.08 });
  samePoint(at(19).palletB, at(0).palletA);
  samePoint(at(cycle + 19).palletA, at(0).palletA);
  for (const t of [3, 9.3, 12.6, 18.8, cycle, cycle * 2])
    for (const name of ["palletA", "palletB", "truck", "forks"])
      samePoint(
        { y: 0, ...at(t - 1e-6)[name] },
        { y: 0, ...at(t + 1e-6)[name] },
      );
});
const vehicle = (reading = {}, flags = {}, tickets = []) =>
  enrich(
    {
      id: "TP-101",
      gps: { ts: 100 },
      scenario: "Overheating",
      history: [{ ts: 100, coolant: 90, oil: 3, battery: 27, ...reading }],
      ...flags,
    },
    { now: 100, tickets },
  );
test("Effects use sensor values independently of scenario names and confirmation", () => {
  assert.deepEqual(indicators(vehicle()), []);
  const v = vehicle({ coolant: 105, oil: 1.5, battery: 23 }, { gps: null });
  assert.deepEqual(
    indicators(v).map((s) => s.kind),
    ["heat", "oil", "battery", "gps"],
  );
  assert.equal(v.level, 3);
  assert.equal(indicators(v)[0].pending, true);
  const recovering = vehicle({}, {}, [
    { id: "TP-101", fault: "Overheating", active: true },
  ]);
  assert.equal(indicators(recovering)[0].kind, "recovering");
  assert.equal(indicators(recovering)[0].pending, false);
  assert.equal(hold(recovering), "Safety stop");
  assert.equal(hold(vehicle()), "");
});
test("Paused or stale engine streams hold motion and stale readings cannot emit heat", () => {
  const v = vehicle({ coolant: 119, ts: 90 });
  assert.equal(hold(v), "Sensors stale");
  assert.equal(indicators(v)[0].kind, "stale");
  assert.equal(hold(vehicle({}, { paused: true })), "Simulator paused");
});
