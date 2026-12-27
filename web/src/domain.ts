export type Reading = {
  ts: number;
  coolant: number;
  oil: number;
  battery: number;
  rpm: number;
};
export type Truck = {
  id: string;
  route: string;
  scenario: string;
  paused: boolean;
  paired?: number;
  history: Reading[] | null;
  gps: { ts: number; lat: number; lng: number; speed: number } | null;
};
export type Ticket = {
  num: number;
  id: string;
  started: number;
  updated: number;
  evidence: string;
  active: boolean;
  status: string;
  owner: string;
  fault: string;
};
export type Fleet = {
  fleet: Truck[];
  tickets: Ticket[];
  now: number;
  events: {
    num: number;
    seq: number;
    ts: number;
    actor: string;
    action: string;
    note: string;
  }[];
};
export const colors = ["#087f72", "#bc6a00", "#c5323c", "#64748b"];
export const statuses = ["Healthy", "Warning", "Critical", "Unknown"];
export const steps = [
  "Open",
  "Acknowledged",
  "Assigned",
  "In progress",
  "Resolved",
  "Closed",
];
export const actions = [
  "Acknowledge",
  "Assign",
  "Start work",
  "Resolve",
  "Close ticket",
];
export function enrich(v: Truck, s: Fleet) {
  const engine = v.history?.at(-1);
  const stale = !engine || s.now - engine.ts >= 10;
  const lost = !v.gps || s.now - v.gps.ts >= 10;
  const tickets = s.tickets.filter((t) => t.id === v.id);
  const active = tickets.filter((t) => t.active);
  const faults = active.filter((t) => t.fault != "GPS loss");
  const level = stale
    ? 3
    : faults.some((t) => t.fault != "Battery")
      ? 2
      : faults.length
        ? 1
        : lost
          ? 3
          : 0;
  const health = stale
    ? null
    : Math.max(
        0,
        100 - faults.reduce((n, t) => n + (t.fault == "Battery" ? 20 : 40), 0),
      );
  return { ...v, engine, stale, lost, level, health, active, tickets };
}
export type Vehicle = ReturnType<typeof enrich>;
export const clock = (ts?: number) =>
  ts
    ? new Date(ts * 1000).toLocaleTimeString("en-GB", {
        timeZone: "Asia/Kolkata",
      })
    : "—";
export async function send(path: string, body?: object) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  if (!r.ok)
    throw Error("Action failed. Check the current status and required fields.");
}

export const scenarios = [
  "Normal",
  "Spike",
  "Overheating",
  "Oil pressure",
  "Battery",
  "GPS loss",
];
