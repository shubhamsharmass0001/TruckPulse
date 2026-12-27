import { test } from "node:test";
import assert from "node:assert/strict";
import { enrich } from "./src/domain.ts";
import {
  routeSegments,
  propose,
  cost,
  rate,
  ist,
  epoch,
  handover,
  csv,
} from "./src/operations.ts";
test("GPS gaps break trails and stop durations", () => {
  const { paths, stops } = routeSegments(
    [1, 3, null, 7, 9, 20].map((ts) => ({
      ts,
      gps: ts ? { ts, speed: 0 } : null,
    })),
  );
  assert.deepEqual(
    paths.map((p) => p.length),
    [2, 2, 1],
  );
  assert.deepEqual(
    stops.map((s) => s.seconds),
    [2, 2, 0],
  );
});
test("A flat coolant signal is unknown and clears when fresh values return", () => {
  const v = {
    history: Array.from({ length: 7 }, (_, i) => ({
      ts: 20 + i * 2,
      coolant: 81,
    })),
    gps: { ts: 32 },
  };
  const s = { now: 33, tickets: [] };
  assert.equal(enrich(v, s).health, null);
  v.history[6].coolant = 83;
  assert.equal(enrich(v, s).health, 100);
});
test("IST shift crosses midnight once and preserves epoch", () => {
  const n = epoch("2026-03-05T23:55");
  assert.equal(ist(n + 600), "2026-03-06 00:05:00");
  const s = {
    tickets: [
      { num: 1, status: "Open", updated: n },
      { num: 2, status: "Closed" },
    ],
    visits: [],
    now: n + 90000,
  };
  assert.deepEqual(
    handover(s).map((x) => [x.t.num, x.overdue]),
    [[1, true]],
  );
});
test("Planner accounts for bay, truck and technician overlaps", () => {
  const schedule = [
    { bay: 1, id: "A", technician: "Sam", starts: 100, ends: 400 },
  ];
  assert.equal(propose(schedule, "B", "Jan", 2, 100, 5).bay, 2);
  for (const [id, person] of [
    ["A", "Jan"],
    ["B", "sam"],
  ])
    assert.equal(propose(schedule, id, person, 2, 100, 5).starts, 400);
  assert.equal(propose(schedule, "B", "Jan", 1, 400, 5).starts, 400);
});
test("Incomplete distance, report export and fixed policy costs", () => {
  assert.equal(rate({ samples: 20, km: 5, litres: 2 }), "40.00");
  assert.equal(rate({ samples: 20, km: 5, incomplete: 1 }), "Missing inputs");
  assert.equal(rate({ samples: 20, km: 0.4, litres: 1 }), "Under 1 km");
  assert.equal(csv([['a"b', "=1"]]), '"a""b","\'=1"');
  assert.equal(
    cost(
      [
        [10, 1],
        [2, 4],
      ],
      10,
      100,
    ).total,
    250,
  );
});
