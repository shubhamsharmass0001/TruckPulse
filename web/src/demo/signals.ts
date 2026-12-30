import type { Truck, Reading } from "../domain";
import type { Sample, Report } from "../operations";
import routes from "./routes.json";

// Same 240 s drive + 24 s stop and fault waveforms as sim/run.py.
// GPS speed is already in km/h here, so no OsmAnd knot conversion.
export function sample(v: Truck, i: number, ts: number): Sample {
  const [a, b, c, d] = routes[i];
  const age = ts - v.changed,
    f = v.scenario,
    phase = (age + v.seed) / 4 + i;
  const t = ts + i * 47,
    elapsed = t % 264,
    progress = Math.min(1, elapsed / 240);
  const u = Math.floor(t / 264) % 2 ? progress : 1 - progress;
  const moving = elapsed < 240;
  const speed = moving ? Math.hypot((a - c) * 111, (b - d) * 108) * 15 : 0;
  const hot = f === "Overheating" || (f === "Spike" && age < 3);
  const cos = Math.cos(phase),
    sin = Math.sin(phase);
  return {
    ts,
    gps:
      f === "GPS loss"
        ? null
        : { ts, lat: a + (c - a) * u, lng: b + (d - b) * u, speed },
    engine: {
      ts,
      rpm: Math.round((moving ? 1450 : 650) + (moving ? 210 : 25) * cos),
      fuel: +(2.1 + speed * (0.245 + 0.009 * (i % 4)) + 0.1 * cos).toFixed(2),
      coolant:
        f === "Frozen coolant"
          ? 87.3
          : +((hot ? 112 : 86 + (i % 5)) + 2 * sin).toFixed(1),
      oil: +((f === "Oil pressure" ? 1 : 3.6) + 0.2 * cos).toFixed(2),
      battery: +(
        27.2 +
        0.3 * sin -
        (f === "Battery" ? Math.min(5.5, age * 0.8) : 0)
      ).toFixed(1),
    },
  };
}

const rules = [
  ["Overheating", "coolant", 105, 98, "°C"],
  ["Oil pressure", "oil", 1.5, 2, "bar"],
  ["Battery", "battery", 23, 24, "V"],
] as const;

// Match Rule.java. Require consecutive readings across both transitions.
export function check(
  history: Reading[],
  record: (
    fault: string,
    active: boolean,
    since: number,
    evidence: string,
  ) => void,
) {
  const last = history.at(-1)!;
  for (const [fault, key, limit, clear, unit] of rules) {
    const high = limit > clear;
    const bad = high ? last[key] >= limit : last[key] <= limit;
    const needed = bad ? 3 : 5;
    const rows = history.slice(-needed);
    if (
      rows.length !== needed ||
      !rows.every(
        (r, i) =>
          (!i || r.ts - rows[i - 1].ts <= 4) &&
          (bad
            ? high
              ? r[key] >= limit
              : r[key] <= limit
            : high
              ? r[key] <= clear
              : r[key] >= clear),
      )
    )
      continue;
    record(
      fault,
      bad,
      rows[0].ts,
      last[key] +
        " " +
        unit +
        " · " +
        needed +
        " readings · limit " +
        (high ? "≥ " : "≤ ") +
        limit +
        " " +
        unit,
    );
  }
}
export function report(v: Truck, rows: Sample[]): Report {
  let litres = 0,
    km = 0,
    idle = 0,
    brakes = 0,
    incomplete = 0;
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i],
      dt = b.ts - a.ts;
    if (
      dt > 4 ||
      !a.gps ||
      !b.gps ||
      a.engine?.fuel == null ||
      b.engine?.fuel == null
    ) {
      incomplete++;
      continue;
    }
    km += (a.gps.speed * dt) / 3600;
    litres += (a.engine.fuel * dt) / 3600;
    if (a.gps.speed < 1 && a.engine.rpm > 0) idle += dt;
    if ((a.gps.speed - b.gps.speed) / 3.6 / dt >= 3) brakes++;
  }
  return {
    id: v.id,
    route: v.route,
    first_ts: rows[0]?.ts ?? null,
    last_ts: rows.at(-1)?.ts ?? null,
    samples: rows.length,
    km: rows.length ? km : null,
    litres: rows.length ? litres : null,
    idle,
    brakes,
    incomplete,
  };
}
