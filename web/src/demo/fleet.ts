import {
  scenarios,
  steps,
  type Fleet,
  type Truck,
  type Ticket,
  type Visit,
} from "../domain";
import type { Sample, Timeline } from "../operations";
import { sample, check, report } from "./signals";

const routes = [
  "Hebbal",
  "Whitefield",
  "Silk Board",
  "Yeshwanthpur",
  "Indiranagar",
  "Electronic City",
  "Kengeri",
  "Marathahalli",
  "Peenya",
  "Jayanagar",
  "Hennur",
  "KR Puram",
];
const now = () => Math.floor(Date.now() / 1000);
function requireValid(condition: unknown): asserts condition {
  if (!condition) throw Error("Invalid demo action");
}

class Session {
  state: Fleet;
  samples = new Map<string, Sample[]>();
  controls = new Map<string, Timeline["events"]>();
  seeds = new Map<string, number>();
  seq = 0;
  tick: number;
  constructor(time: number, warm: boolean) {
    this.tick = warm ? time - 1080 : time;
    const fleet = routes.map((route, i) => {
      const id = "DT-" + (101 + i);
      this.samples.set(id, []);
      this.controls.set(id, []);
      return {
        id,
        route,
        changed: this.tick,
        scenario: "Normal",
        seed: 731 + i,
        paused: false,
        replay: null,
        history: [],
        gps: null,
      };
    });
    this.state = { fleet, events: [], tickets: [], visits: [], now: this.tick };
    if (warm) {
      // Build enough real simulated history to demonstrate replay immediately.
      for (const [index, age, fault] of [
        [1, 150, "Overheating"],
        [5, 120, "Battery"],
        [8, 90, "GPS loss"],
      ] as const) {
        this.advance(time - age);
        this.control(fleet[index], fault);
      }
      this.advance(time);
    } else this.emit(time);
  }
  advance(time: number) {
    // Bound catch-up work for suspended background tabs.
    if (time - this.tick > 3600) this.tick = time - 3600;
    while (this.tick + 2 <= time) {
      this.tick += 2;
      this.emit(this.tick);
    }
    this.state.now = time;
  }
  emit(ts: number) {
    this.state.now = ts;
    this.state.fleet.forEach((v, i) => {
      if (v.paused) return;
      const row = sample(v, i, ts),
        rows = this.samples.get(v.id)!;
      rows.push(row);
      while (rows.length && rows[0].ts < ts - 3600) rows.shift();
      const history = v.history!;
      history.push(row.engine!);
      if (history.length > 30) history.shift();
      if (row.gps) {
        v.gps = row.gps;
        v.paired = ts;
      }
      check(history, (...args) => this.incident(v, ...args));
      if (v.gps && (row.gps || ts - v.gps.ts >= 10))
        this.incident(
          v,
          "GPS loss",
          !row.gps,
          v.gps.ts,
          row.gps
            ? "Position restored"
            : "No fix for " + (ts - v.gps.ts) + " s · limit 10 s",
        );
    });
  }
  log(t: Ticket, actor: string, action: string, note: string) {
    t.updated = this.state.now;
    this.state.events.unshift({
      num: t.num,
      seq: ++this.seq,
      ts: t.updated,
      actor,
      action,
      note,
    });
  }
  incident(
    v: Truck,
    fault: string,
    active: boolean,
    since: number,
    evidence: string,
  ) {
    const tickets = this.state.tickets;
    const last = tickets.find((t) => t.id === v.id && t.fault === fault);
    if (!last || last.status === "Closed") {
      if (!active) return;
      const t = {
        num: tickets.length + 1,
        id: v.id,
        started: since,
        updated: this.state.now,
        evidence,
        active,
        status: "Open",
        owner: "",
        fault,
        predecessor: last?.num ?? null,
      };
      tickets.unshift(t);
      this.log(t, "Rules", fault, evidence);
    } else if (last.active !== active) {
      last.active = active;
      if (active) {
        last.evidence = evidence;
        if (last.status === "Resolved") last.status = "Open";
      }
      this.log(last, "Rules", active ? "Recurrence" : "Recovered", evidence);
    }
  }
  control(v: Truck, action: string) {
    if (action === "Pause" || action === "Resume")
      v.paused = action === "Pause";
    else {
      const f = action === "Replay" ? v.replay : action;
      requireValid(f && scenarios.includes(f));
      v.scenario = f;
      v.changed = this.state.now;
      v.seed =
        action === "Replay"
          ? this.seeds.get(v.id)!
          : Math.floor(Math.random() * 1000000);
      if (f !== "Normal") {
        v.replay = f;
        this.seeds.set(v.id, v.seed);
      }
    }
    this.controls.get(v.id)!.push({
      kind: "control",
      seq: ++this.seq,
      actor: "Simulator",
      ts: this.state.now,
      action,
      note: v.scenario + " · seed " + v.seed,
    });
  }
  transition(
    num: number,
    { actor, status, owner, note }: Record<string, string>,
  ) {
    const t = this.state.tickets.find((t) => t.num === num);
    requireValid(
      t && actor.trim() && steps[steps.indexOf(t.status) + 1] === status,
    );
    if (status === "Assigned") {
      requireValid(owner.trim());
      t.owner = owner.trim();
    }
    if (t.active)
      requireValid(
        status !== "Closed" && (status !== "Resolved" || note.trim()),
      );
    t.status = status;
    this.log(t, actor, status, note);
  }
  book({
    id,
    starts,
    ends,
    technician,
    bay,
    tasks,
  }: Omit<Visit, "tasks" | "num"> & { tasks: Record<string, number> }) {
    const nums = Object.keys(tasks).map(Number);
    const jobs = this.state.tickets.filter(
      (t) => t.id === id && nums.includes(t.num) && steps.indexOf(t.status) < 4,
    );
    requireValid(
      technician.trim() &&
        jobs.length &&
        jobs.length === nums.length &&
        starts < ends &&
        bay >= 1 &&
        bay <= 24,
    );
    requireValid(
      !this.state.visits.some(
        (v) =>
          (v.ends > this.state.now && v.tasks.some((n) => nums.includes(n))) ||
          (v.starts < ends &&
            starts < v.ends &&
            (v.id === id ||
              v.bay === bay ||
              v.technician.toLowerCase() === technician.toLowerCase())),
      ),
    );
    const num = this.state.visits.length + 1;
    this.state.visits.push({
      num,
      id,
      starts,
      ends,
      technician,
      bay,
      tasks: nums,
    });
    for (const t of jobs) {
      if (t.status === "Open")
        this.transition(t.num, {
          actor: "Workshop",
          status: "Acknowledged",
          owner: "",
          note: "Visit #" + num,
        });
      if (t.status === "Acknowledged") t.status = "Assigned";
      t.owner = technician;
      this.log(
        t,
        "Workshop",
        "Visit #" + num,
        technician + " · bay " + bay + " · " + tasks[t.num] + " min",
      );
    }
  }
  read(path: string, query: URLSearchParams) {
    const s = this.state;
    const from = Number(query.get("from")),
      to = Number(query.get("to"));
    const inRange = (r: { ts: number }) => r.ts >= from && r.ts <= to;
    if (path === "/api/state") return s;
    if (path === "/api/quality")
      return s.fleet.flatMap(({ id }) => {
        const recent = this.samples
          .get(id)!
          .slice(-30)
          .filter((r) => r.ts > s.now - 60);
        return (["engine", "gps"] as const).map((kind) => ({
          id,
          kind,
          duplicates: 0,
          late: 0,
          missing: 30 - recent.filter((row) => row[kind]).length,
        }));
      });
    if (path === "/api/efficiency")
      return s.fleet
        .filter((v) => !query.get("id") || query.get("id") === v.id)
        .map((v) => report(v, this.samples.get(v.id)!.filter(inRange)));
    if (path.startsWith("/api/timeline/")) {
      const id = path.split("/").at(-1)!,
        rows = this.samples.get(id)!;
      const tickets = s.tickets.filter((t) => t.id === id);
      const events = s.events
        .filter((e) => tickets.some((t) => e.num === t.num))
        .map((e) => ({ ...e, kind: "ticket" }));
      return {
        samples: rows.filter(inRange),
        prior: rows.findLast((r) => r.ts < from && r.gps)?.gps ?? null,
        events: [...events, ...this.controls.get(id)!]
          .filter(inRange)
          .sort((a, b) => a.seq - b.seq),
        asof: s.now,
      } satisfies Timeline;
    }
    throw Error("Unknown view");
  }
}

let session = new Session(now(), true);
export async function respond(path: string, options?: RequestInit) {
  const { pathname, searchParams } = new URL(path, location.origin);
  if (pathname.startsWith("/lab/"))
    return (await import("./replay")).historical(
      pathname,
      options?.body as string,
    );
  const time = now();
  session.advance(time);
  if (options?.method !== "POST")
    return Response.json(session.read(pathname, searchParams));
  const body = JSON.parse(String(options.body));
  const [, , action, id, value] = pathname.split("/");
  if (action === "control") {
    const v = session.state.fleet.find((t) => t.id === id);
    requireValid(v);
    session.control(v, decodeURIComponent(value));
  } else if (action === "ticket") session.transition(+id, body);
  else if (action === "visits") session.book(body);
  else if (action === "reset") session = new Session(time, false);
  else return new Response(null, { status: 404 });
  window.dispatchEvent(new Event("truckpulse:update"));
  return new Response(null, { status: 204 });
}
