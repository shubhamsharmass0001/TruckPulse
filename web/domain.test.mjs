import { test } from "node:test";
import assert from "node:assert/strict";
import { enrich } from "./src/domain.ts";
const truck = { id: "DT-001", history: [{ ts: 100 }], gps: { ts: 100 } };
test("Stale sensors have unknown health", () => {
  assert.equal(enrich(truck, { now: 110, tickets: [] }).health, null);
});
test("Expired GPS does not deduct mechanical health", () => {
  const row = enrich(
    { ...truck, gps: { ts: 90 } },
    { now: 101, tickets: [{ id: truck.id, fault: "GPS loss", active: true }] },
  );
  assert.equal(row.health, 100);
  assert.equal(row.lost, true);
});
test("Current faults alone deduct points", () => {
  const tickets = ["Battery", "Oil pressure", "Overheating"].map(
    (fault, i) => ({ fault, id: truck.id, active: i !== 2 }),
  );
  const row = enrich(truck, { now: 102, tickets });
  assert.equal(row.health, 40);
  assert.equal(row.level, 2);
});
