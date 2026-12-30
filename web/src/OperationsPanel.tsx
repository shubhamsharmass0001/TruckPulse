import { interview, request } from "./domain";
import { useEffect, useState } from "react";
import {
  Route,
  History,
  Gauge,
  RadioTower,
  CalendarClock,
  BookOpenCheck,
  Download,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Fleet, Vehicle, send } from "./domain";
import {
  day,
  epoch,
  ist,
  propose,
  handover,
  rate,
  csv,
  download,
  number,
  type Report,
} from "./operations";
import { Replay } from "./Replay";

export const tools = [
  "Trips",
  "Incidents",
  "Efficiency",
  "Data quality",
  "Workshop",
  "Shift handover",
] as const;
export type Tool = (typeof tools)[number];
const icons = [Route, History, Gauge, RadioTower, CalendarClock, BookOpenCheck];
type Props = {
  s: Fleet;
  fleet: Vehicle[];
  v: Vehicle;
  open: (id: string) => void;
  choose: (id: string) => void;
  tool: Tool;
  select: (tool: Tool, num?: number) => void;
  num?: number;
};

export function Operations({
  s,
  fleet,
  v,
  open,
  choose,
  tool,
  select,
  num,
}: Props) {
  const t =
    s.tickets.find((x) => x.num === num && x.id === v.id) ?? v.tickets[0];
  const review = (n: number) => select("Incidents", n);
  const byVehicle = ["Trips", "Incidents", "Workshop"].includes(tool);
  return (
    <div className="ops">
      <nav aria-label="Operations tools">
        <small>OPERATIONS</small>
        {tools.map((x, i) => {
          const I = icons[i];
          return (
            <button
              key={x}
              aria-current={tool === x ? "page" : undefined}
              onClick={() => select(x)}
            >
              <I />
              {x}
            </button>
          );
        })}
      </nav>
      <div className="opsContent">
        <div className="opsTitle">
          <div>
            <small>FLEET OPERATIONS / BENGALURU</small>
            <h1>{tool}</h1>
          </div>
          {byVehicle && (
            <select
              aria-label="Operations vehicle"
              value={v.id}
              onChange={(e) => {
                choose(e.target.value);
                select(tool);
              }}
            >
              {fleet.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.id} · {x.route}
                </option>
              ))}
            </select>
          )}
          {tool === "Incidents" && t && (
            <select
              value={t.num}
              aria-label="Choose incident"
              onChange={(e) => review(+e.target.value)}
            >
              {v.tickets.map((x) => (
                <option key={x.num} value={x.num}>
                  #{x.num} · {x.fault} · {x.status}
                </option>
              ))}
            </select>
          )}
        </div>
        {tool === "Trips" && (
          <Replay key={v.id} v={v} s={s} open={open} review={review} />
        )}
        {tool === "Incidents" &&
          (t ? (
            <Replay key={t.num} s={s} v={v} t={t} open={open} review={review} />
          ) : (
            <p>
              No incidents recorded for {v.id}. Select another vehicle to review
              its history.
            </p>
          ))}
        {tool === "Efficiency" && (
          <Efficiency s={s} fleet={fleet} open={open} />
        )}
        {tool === "Data quality" && <Quality fleet={fleet} open={open} />}
        {tool === "Workshop" && (
          <Workshop v={v} s={s} choose={choose} review={review} />
        )}
        {tool === "Shift handover" && <Shift s={s} review={review} />}
      </div>
    </div>
  );
}

function useRows<T>(url: string, period?: number) {
  const [rows, setRows] = useState<T[]>(),
    [error, fail] = useState(false),
    [key, change] = useState(0);
  useEffect(() => {
    setRows(undefined);
    fail(false);
    if (!url) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const r = await request(url, { signal: controller.signal });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!controller.signal.aborted) {
          setRows(data);
          fail(false);
        }
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    };
    load();
    const interval = period ? setInterval(load, period) : undefined;
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [url, key, period]);
  return { rows, error, refresh: () => change(key + 1) };
}
function Efficiency({ s, fleet, open }: Pick<Props, "s" | "fleet" | "open">) {
  const [date, setDate] = useState(day(s.now)),
    [vehicle, pick] = useState(""),
    [band, filter] = useState("All");
  const [start, begin] = useState(() =>
      day(s.now - 900) === date ? ist(s.now - 900).slice(11, 16) : "00:00",
    ),
    [end, finish] = useState("");
  const from = epoch(date + "T" + start);
  const to = end ? epoch(date + "T" + end) : epoch(date + "T00:00") + 86400;
  const valid = from < to;
  const { rows, error, refresh } = useRows<Report>(
    valid
      ? "/api/efficiency?from=" + from + "&to=" + to + "&id=" + vehicle
      : "",
  );
  const cohort = (r: Report) =>
    r.km != null && r.km >= 1
      ? r.km < 10
        ? "1–10 km"
        : "10+ km"
      : "Under 1 km";
  const visible =
    rows?.filter((r) => band === "All" || cohort(r) === band) ?? [];
  const titles = [
    "Truck",
    "Route",
    "Distance (km)",
    "Idle (s)",
    "Fuel (L)",
    "L/100 km",
    "Harsh brakes",
    "Missing intervals",
  ];
  const cells = (r: Report) => [
    r.id,
    r.route,
    number(r.km),
    r.km != null ? r.idle : "—",
    number(r.litres),
    rate(r),
    r.km != null ? r.brakes : "—",
    r.samples ? r.incomplete : "—",
  ];
  function exportRows() {
    download(
      new Blob(
        [
          csv([
            [
              ...titles,
              "From IST",
              "Until IST",
              "First sample IST",
              "Last sample IST",
              "Source",
            ],
            ...visible.map((r) => [
              ...cells(r),
              ist(from),
              ist(to),
              r.first_ts ? ist(r.first_ts) : "",
              r.last_ts ? ist(r.last_ts) : "",
              interview
                ? "TruckPulse browser simulator"
                : "TruckPulse simulator + Traccar GPS",
            ]),
          ]),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
      "efficiency-" + date + ".csv",
    );
  }
  return (
    <>
      <div className="opsControls">
        <label>
          Service date · IST
          <input
            type="date"
            max={day(s.now)}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              begin("00:00");
              finish("");
            }}
          />
        </label>
        <label>
          From · IST
          <input
            type="time"
            value={start}
            onChange={(e) => begin(e.target.value)}
          />
        </label>
        <label>
          Until · IST
          <input
            type="time"
            value={end}
            onChange={(e) => finish(e.target.value)}
          />
        </label>
        <label>
          Vehicle
          <select value={vehicle} onChange={(e) => pick(e.target.value)}>
            <option value="">All vehicles</option>
            {fleet.map((v) => (
              <option key={v.id}>{v.id}</option>
            ))}
          </select>
        </label>
        <label>
          Distance group
          <select value={band} onChange={(e) => filter(e.target.value)}>
            {["All", "Under 1 km", "1–10 km", "10+ km"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <button onClick={refresh}>
          <RefreshCw />
          Refresh
        </button>
        <button
          className="primary"
          disabled={!visible.length || error}
          onClick={exportRows}
        >
          <Download />
          Export CSV
        </button>
      </div>
      <p>
        {interview
          ? "Browser simulation of routes and GPS."
          : "Simulated routes and Traccar GPS."}{" "}
        Leave Until blank for the rest of the day. Compare vehicles in the same
        distance group. Only observed intervals count. The fuel rate requires at
        least 1 km and complete inputs.
      </p>
      {error ? (
        <p>Could not load reports. Try Refresh.</p>
      ) : !valid ? (
        <p>Choose a date and valid start and end times.</p>
      ) : !rows ? (
        <p>Calculating totals…</p>
      ) : !visible.length ? (
        <p>No matching routes.</p>
      ) : (
        <div className="opsTable">
          <table>
            <thead>
              <tr>
                {titles.map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  {cells(r).map((cell, i) => (
                    <td key={i}>
                      {i === 0 ? (
                        <button onClick={() => open(r.id)}>{cell}</button>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Idling means the engine is running below 1 km/h. The demo flags braking
        at 3 m/s² or greater. Missing intervals include absent inputs and gaps
        over four seconds.
      </p>
    </>
  );
}

type Delivery = {
  id: string;
  kind: string;
  duplicates: number;
  late: number;
  missing: number;
};
function Quality({ fleet, open }: Pick<Props, "fleet" | "open">) {
  const { rows, error, refresh } = useRows<Delivery>("/api/quality", 5000);
  return (
    <>
      <p>
        Each device normally sends 30 samples per channel per minute. Missing
        counts estimate the last 60 seconds. Late and duplicate counts
        accumulate since monitoring began or the last demo reset.
      </p>
      {error ? (
        <button onClick={refresh}>Retry quality check</button>
      ) : !rows ? (
        <p>Checking channels…</p>
      ) : (
        <div className="opsTable">
          <table>
            <thead>
              <tr>
                {[
                  "Device",
                  "Signal status",
                  "GPS missing",
                  "Engine missing",
                  "Late",
                  "Duplicates",
                  "Test input",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fleet.map((v) => {
                const channels = rows.filter((x) => x.id === v.id);
                const gps = channels.find((x) => x.kind === "gps"),
                  engine = channels.find((x) => x.kind === "engine");
                const label = [
                  v.frozen ? "Coolant frozen" : v.stale && "Engine stale",
                  v.lost && "GPS gap",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <tr key={v.id}>
                    <td>
                      <button onClick={() => open(v.id)}>{v.id}</button>
                    </td>
                    <td>
                      <span className={"badge tone" + (label ? 3 : 0)}>
                        {label || "Fresh"}
                      </span>
                    </td>
                    <td>{gps?.missing ?? "—"}</td>
                    <td>{engine?.missing ?? "—"}</td>
                    <td>{channels.reduce((n, c) => n + c.late, 0)}</td>
                    <td>{channels.reduce((n, c) => n + c.duplicates, 0)}</td>
                    <td>
                      <button
                        disabled={v.paused}
                        onClick={() =>
                          send(
                            "/api/control/" +
                              v.id +
                              "/" +
                              (v.scenario === "Frozen coolant"
                                ? "Normal"
                                : "Frozen%20coolant"),
                          )
                        }
                      >
                        {v.scenario === "Frozen coolant"
                          ? "Restore input"
                          : "Freeze coolant"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Seven identical consecutive coolant readings flag a possible frozen
        sensor. Health is unknown until a fresh value arrives. The test input
        replaces the selected demo scenario.
      </p>
    </>
  );
}

function Workshop({
  s,
  v,
  choose,
  review,
}: Pick<Props, "s" | "v" | "choose"> & { review: (n: number) => void }) {
  const [tech, setTech] = useState(""),
    [bays, capacity] = useState(2),
    [lengths, edit] = useState<Record<number, number>>({});
  const [start, setStart] = useState(() =>
    ist(Math.ceil((s.now + 300) / 900) * 900)
      .slice(0, 16)
      .replace(" ", "T"),
  );
  const [message, status] = useState(""),
    [busy, save] = useState(false);
  const active = s.tickets.filter(
    (t) => !["Resolved", "Closed"].includes(t.status),
  );
  const tasks = active.filter(
    (t) =>
      t.id === v.id &&
      !s.visits.some((j) => j.ends > s.now && j.tasks.includes(t.num)),
  );
  const ids = Array.from(new Set(active.map((t) => t.id)));
  const minutes = tasks.reduce((n, t) => n + (lengths[t.num] ?? 30), 0);
  const slot = propose(s.visits, v.id, tech, bays, epoch(start), minutes);
  async function book() {
    if (!slot) return;
    save(true);
    try {
      await send("/api/visits", {
        ...slot,
        technician: tech.trim(),
        id: v.id,
        tasks: Object.fromEntries(
          tasks.map((t) => [t.num, lengths[t.num] ?? 30]),
        ),
      });
      status(
        "Visit booked for " +
          v.id +
          " · bay " +
          slot.bay +
          ". Tickets assigned to " +
          tech.trim() +
          ".",
      );
    } catch {
      status(
        "This booking is unavailable. Check the start time and current schedule, then try again.",
      );
    } finally {
      save(false);
    }
  }
  return (
    <>
      <p>
        Combine outstanding repairs into one visit per truck. Booking
        acknowledges open tickets and assigns every listed job to the chosen
        technician.
      </p>
      <div className="vehicleChips">
        {ids.map((id) => (
          <button
            key={id}
            aria-pressed={id === v.id}
            onClick={() => {
              choose(id);
              status("");
            }}
          >
            {id} · {active.filter((t) => t.id === id).length}
          </button>
        ))}
      </div>
      <div className="replayGrid">
        <section>
          <h3>Outstanding work · {v.id}</h3>
          {tasks.map((t) => (
            <div key={t.num} className="task">
              <button onClick={() => review(t.num)}>
                #{t.num} · {t.fault} <ArrowRight />
              </button>
              <label>
                Minutes
                <input
                  min="5"
                  max="480"
                  type="number"
                  aria-label={"Minutes for ticket " + t.num}
                  value={lengths[t.num] ?? 30}
                  onChange={(e) =>
                    edit({ ...lengths, [t.num]: +e.target.value })
                  }
                />
              </label>
            </div>
          ))}
          {!tasks.length && <p>No unbooked work on this truck.</p>}
          <div className="opsControls">
            <label>
              Available bays
              <input
                type="number"
                min={1}
                max={24}
                value={bays}
                onChange={(e) => capacity(+e.target.value)}
              />
            </label>
            <label>
              Earliest time · IST
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Technician
              <input
                maxLength={79}
                placeholder="Technician name"
                value={tech}
                onChange={(e) => setTech(e.target.value)}
              />
            </label>
          </div>
          {slot && (
            <article className="proposal">
              <small>PROPOSED VISIT · {minutes} MIN</small>
              <h3>
                Bay {slot.bay} · {ist(slot.starts)} IST
              </h3>
              <p>Until {ist(slot.ends)} IST</p>
              <button
                disabled={
                  busy ||
                  !tech.trim() ||
                  slot.starts < s.now ||
                  tasks.some((t) => {
                    const n = lengths[t.num] ?? 30;
                    return !Number.isInteger(n) || n < 5 || n > 480;
                  })
                }
                className="primary"
                onClick={book}
              >
                Book visit
              </button>
              {slot.starts < s.now && <p>Choose a future time.</p>}
            </article>
          )}
          {message && <p role="status">{message}</p>}
        </section>
        <section>
          <h3>Workshop schedule</h3>
          {!s.visits.length && <p>No visits booked yet.</p>}
          {s.visits.map((j) => (
            <article key={j.num}>
              <b>
                Bay {j.bay} · {j.id} · {j.technician}
              </b>
              <p>
                {ist(j.starts)} – {ist(j.ends)} IST
              </p>
              <div className="vehicleChips">
                {j.tasks.map((n) => (
                  <button key={n} onClick={() => review(n)}>
                    #{n}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>
      </div>
    </>
  );
}
function Shift({ s, review }: { s: Fleet; review: (n: number) => void }) {
  const rows = handover(s);
  return (
    <>
      <p>
        Open work as of {ist(s.now)} IST. A follow-up is overdue after 24 hours
        without an update or after its booked visit ends.
      </p>
      <div className="metrics">
        {[
          ["Unresolved", rows.length],
          ["Unassigned", rows.filter((r) => r.unassigned).length],
          ["Overdue", rows.filter((r) => r.overdue).length],
        ].map(([label, n]) => (
          <div key={label}>
            {label}
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      {rows.map(({ t, overdue }) => (
        <button className="shiftItem" key={t.num} onClick={() => review(t.num)}>
          <b>
            #{t.num} · {t.id}
          </b>
          <span>
            {t.fault} · {t.status}
            <small>
              {t.owner || "Unassigned"} · {ist(t.updated)} IST
            </small>
          </span>
          {overdue && <span className="badge tone2">Overdue</span>}
          <ArrowRight />
        </button>
      ))}
      {!rows.length && <p>All incidents resolved.</p>}
    </>
  );
}
