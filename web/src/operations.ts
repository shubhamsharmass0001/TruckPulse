import type { Fleet, Truck, Ticket, Reading, Visit } from "./domain";
export type Fix = NonNullable<Truck["gps"]>;
export type Sample = { ts: number; engine: Reading | null; gps: Fix | null };
export type Timeline = {
  samples: Sample[];
  prior: Fix | null;
  events: {
    ts: number;
    seq: number;
    kind: string;
    num?: number;
    action: string;
    actor: string;
    note: string;
  }[];
  asof: number;
};
export type Report = {
  id: string;
  route: string;
  first_ts: number | null;
  last_ts: number | null;
  samples: number;
  km: number | null;
  litres: number | null;
  idle: number;
  brakes: number;
  incomplete: number;
};
export const ist = (ts: number) =>
  new Date((ts + 19800) * 1000).toISOString().slice(0, 19).replace("T", " ");
export const day = (ts: number) => ist(ts).slice(0, 10);
export const epoch = (d: string) => Date.parse(d + "+05:30") / 1000;
export const number = (n: number | null) => (n == null ? "—" : n.toFixed(2));
export function rate(r: Report) {
  if (!r.samples) return "No data";
  if (r.incomplete || r.litres == null) return "Missing inputs";
  if (r.km == null || r.km < 1) return "Under 1 km";
  return number((100 * r.litres) / r.km);
}
export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export function download(data: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export function routeSegments(rows: Sample[]) {
  const paths: Fix[][] = [];
  const stops: { ts: number; seconds: number }[] = [];
  let prev: Fix | undefined, stop: { ts: number; seconds: number } | undefined;
  for (const { gps } of rows) {
    if (!gps) {
      prev = undefined;
      stop = undefined;
      continue;
    }
    if (!prev || gps.ts - prev.ts > 4) {
      paths.push([]);
      stop = undefined;
    }
    paths.at(-1)!.push(gps);
    if (gps.speed < 1) {
      if (!stop) {
        stop = { ts: gps.ts, seconds: 0 };
        stops.push(stop);
      }
      stop.seconds = gps.ts - stop.ts;
    } else stop = undefined;
    prev = gps;
  }
  return { paths, stops };
}
export function propose(
  visits: Visit[],
  id: string,
  technician: string,
  bays: number,
  earliest: number,
  minutes: number,
) {
  if (
    !Number.isInteger(bays) ||
    bays < 1 ||
    bays > 24 ||
    !Number.isFinite(earliest) ||
    !Number.isInteger(minutes) ||
    minutes < 5
  )
    return;
  const jobs = visits.slice().sort((a, b) => a.starts - b.starts);
  let best: { starts: number; ends: number; bay: number } | undefined;
  for (let bay = 1; bay <= bays; bay++) {
    let starts = earliest;
    for (const v of jobs) {
      if (
        v.bay !== bay &&
        v.id !== id &&
        v.technician.toLowerCase() !== technician.trim().toLowerCase()
      )
        continue;
      if (starts < v.ends && starts + minutes * 60 > v.starts) starts = v.ends;
    }
    if (!best || starts < best.starts)
      best = { starts, bay, ends: starts + minutes * 60 };
  }
  return best;
}
export function handover(s: Fleet) {
  return s.tickets
    .filter(
      (t) => t.status !== "Closed" && (t.status !== "Resolved" || t.active),
    )
    .map((t) => ({
      t,
      overdue:
        s.now - t.updated >= 86400 ||
        s.visits.some((v) => v.ends < s.now && v.tasks.includes(t.num)),
      unassigned: !t.owner,
    }));
}
export function nextAction(t: Ticket) {
  if (t.status === "Resolved" && t.active) return "Wait for sensor recovery";
  return (
    {
      Open: "Acknowledge",
      Acknowledged: "Assign technician",
      Assigned: "Start work",
      "In progress": t.active ? "Review active alert" : "Confirm resolution",
      Resolved: "Confirm closure",
      Closed: "No open action",
    } as Record<string, string>
  )[t.status];
}
export function cost(matrix: number[][], inspection: number, miss: number) {
  const inspections = matrix.reduce(
    (n, r) => n + r.slice(1).reduce((a, b) => a + b, 0),
    0,
  );
  const missed = matrix.slice(1).reduce((n, r) => n + r[0], 0);
  const falseAlarms = matrix[0].slice(1).reduce((n, x) => n + x, 0);
  return {
    inspections,
    missed,
    falseAlarms,
    inspectionCost: inspections * inspection,
    missCost: missed * miss,
    total: inspections * inspection + missed * miss,
  };
}
