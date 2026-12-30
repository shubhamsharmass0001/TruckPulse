import { interview, request } from "./domain";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  PanelsTopLeft,
  MapPinned,
  Warehouse,
  Box,
  Wrench,
  FlaskConical,
  SlidersHorizontal,
  Truck,
  TriangleAlert,
  Radio,
  ChevronRight,
  X,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pause,
  Play,
  RotateCcw,
  CheckCircle2,
  OctagonAlert,
  RadioTower,
  ClipboardList,
  Menu,
} from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import {
  Vehicle,
  Fleet,
  Ticket,
  enrich,
  clock,
  send,
  steps,
  actions,
  colors,
  scenarios,
  statuses,
} from "./domain";
import { FleetMap } from "./Map";
import { Lab } from "./Lab";
import "./style.css";
import "./theme.css";
import { Depot } from "./Depot";
import { Operations, type Tool } from "./OperationsPanel";
import { Diagnostics } from "./Diagnostics";
import { workshopPDF } from "./handover";
import { ist } from "./operations";
import "./operations.css";
const pages = [
  "Fleet overview",
  "Maintenance",
  "Prediction Lab",
  "Simulator",
  "3D depot",
  "Operations",
];
const nav = [
  MapPinned,
  Wrench,
  FlaskConical,
  SlidersHorizontal,
  Warehouse,
  PanelsTopLeft,
];
function Badge({ v }: { v: Vehicle }) {
  const Icon = [CheckCircle2, TriangleAlert, OctagonAlert, RadioTower][v.level];
  return (
    <span className={"badge tone" + v.level}>
      <Icon />
      {v.frozen
        ? "Coolant frozen"
        : v.stale
          ? "Sensors stale"
          : v.level === 3
            ? "GPS stale"
            : statuses[v.level]}
    </span>
  );
}
function Scenario({ v, inspect }: { v: Vehicle; inspect?: () => void }) {
  return (
    <div className="config">
      <select
        aria-label={"Scenario " + v.id}
        value={v.scenario}
        onChange={(e) => send("/api/control/" + v.id + "/" + e.target.value)}
      >
        {scenarios.map((s) => (
          <option key={s} value={s}>
            {s === "Normal"
              ? "Normal readings"
              : s === "Spike"
                ? "Brief spike"
                : s}
          </option>
        ))}
      </select>
      <button
        onClick={() =>
          send("/api/control/" + v.id + "/" + (v.paused ? "Resume" : "Pause"))
        }
      >
        {v.paused ? <Play /> : <Pause />}
        {v.paused ? "Resume" : "Pause"}
      </button>
      {v.scenario !== "Normal" && (
        <button onClick={() => send("/api/control/" + v.id + "/Normal")}>
          Clear fault
        </button>
      )}
      {v.replay && (
        <button
          title={"Replay " + v.replay}
          onClick={() => send("/api/control/" + v.id + "/Replay")}
        >
          Replay {v.replay}
        </button>
      )}
      {inspect && <button onClick={inspect}>Inspect</button>}
    </div>
  );
}
function Workflow({ t }: { t: Ticket }) {
  const [actor, a] = useState("Dispatcher"),
    [owner, o] = useState(""),
    [note, n] = useState("");
  const i = steps.indexOf(t.status);
  return (
    <article>
      <div className="flex items-center gap-2">
        <strong>
          #{t.num} · {t.fault}
        </strong>
        <span className={"ml-auto badge tone" + (t.active ? 2 : 0)}>
          {t.active ? "Active" : "Recovered"}
        </span>
      </div>
      <p>
        {t.evidence} · {clock(t.started)} IST
      </p>
      <b>
        {t.status} {t.owner && " · " + t.owner}
      </b>
      {i < 5 && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await send("/api/ticket/" + t.num, {
              actor,
              status: steps[i + 1],
              owner,
              note,
            });
            n("");
          }}
        >
          <input
            aria-label="Actor"
            required
            maxLength={79}
            value={actor}
            onChange={(e) => a(e.target.value)}
          />
          {i === 1 && (
            <input
              required
              aria-label="Assignee"
              maxLength={79}
              placeholder="Assign to…"
              value={owner}
              onChange={(e) => o(e.target.value)}
            />
          )}
          <input
            aria-label="Note"
            required={i === 3 && t.active}
            maxLength={499}
            value={note}
            onChange={(e) => n(e.target.value)}
            placeholder={
              i === 3 && t.active ? "Override reason required" : "Add note"
            }
          />
          {i === 4 && t.active ? (
            <p>Waiting for recovery</p>
          ) : (
            <button className="primary">{actions[i]}</button>
          )}
        </form>
      )}
    </article>
  );
}
function Detail({
  v,
  s,
  close,
  select,
}: {
  v: Vehicle;
  s: Fleet;
  close: () => void;
  select: (tool: Tool, num?: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="inside">
        <h2>
          <Truck />
          {v.id}
          <Badge v={v} />
          <button
            aria-label="Close details"
            className="ml-auto"
            onClick={close}
          >
            <X />
          </button>
        </h2>
        <p>
          {v.route} · Simulated telemetry ·{" "}
          {v.lost ? "Last fix" : v.gps?.speed.toFixed(1) + " km/h"}{" "}
          {clock(v.gps?.ts)} IST
          <br />
          {v.gps && v.gps.lat.toFixed(5) + "°, " + v.gps.lng.toFixed(5) + "°"}
        </p>
        <div className="config">
          <button onClick={() => select("Trips")}>Trip history</button>
          <button onClick={() => select("Workshop")}>Plan visit</button>
          {v.tickets.length > 0 && (
            <button onClick={() => select("Incidents", v.tickets[0].num)}>
              Incident replay
            </button>
          )}
        </div>
        <Diagnostics v={v} now={s.now} events={s.events} />
        <h3>Health · {v.health ?? "Unknown"}</h3>
        <p>
          100 − 40 per heat or oil fault − 20 for battery. GPS has no deduction.
          Last paired GPS + engine {clock(v.paired)} IST. Last engine sample{" "}
          {clock(v.engine?.ts)} IST.
        </p>
        <h3>Simulate a fault</h3>
        <Scenario v={v} />
        {v.tickets
          .filter((t) => t.status !== "Closed")
          .map((t) => (
            <div key={t.num}>
              <Workflow t={t} />
              <div className="config ticketActions">
                <button onClick={() => select("Incidents", t.num)}>
                  Replay #{t.num}
                </button>
                <button onClick={() => workshopPDF(t, v, s)}>
                  Workshop PDF #{t.num}
                </button>
                {t.predecessor && (
                  <button onClick={() => select("Incidents", t.predecessor!)}>
                    Prior #{t.predecessor}
                  </button>
                )}
              </div>
            </div>
          ))}
        <h3>Engine trends · last 30 readings</h3>
        <div className="trends">
          {(["coolant", "oil", "battery", "rpm", "fuel"] as const).map(
            (k, i) => (
              <article key={k}>
                {
                  [
                    "Coolant",
                    "Oil pressure",
                    "Battery",
                    "Engine speed",
                    "Fuel rate",
                  ][i]
                }
                <h3>
                  {v.engine?.[k] ?? "—"} {["°C", "bar", "V", "rpm", "L/h"][i]}{" "}
                  {v.stale ? " · stale" : ""}
                </h3>
                <ResponsiveContainer width="100%" height={55}>
                  <LineChart data={v.history || []}>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Line
                      isAnimationActive={false}
                      type="linear"
                      dataKey={k}
                      dot={false}
                      strokeWidth={2}
                      stroke={colors[0]}
                    />
                    <Tooltip
                      labelFormatter={(i) => clock(v.history?.[Number(i)]?.ts)}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </article>
            ),
          )}
        </div>
        <p>
          Illustrative rules · three consecutive samples to trigger, five to
          clear
          <br />
          Coolant ≥105 / ≤98 °C · Oil ≤1.5 / ≥2 bar · Battery ≤23 / ≥24 V · GPS
          gap ≥10 s
        </p>
        <h3>Event timeline</h3>
        {!v.tickets.length && <p>No incidents recorded</p>}
        {s.events
          .filter((e) => v.tickets.some((t) => t.num === e.num))
          .map((e) => (
            <article key={e.seq}>
              <b>
                #{e.num} · {e.action}
              </b>{" "}
              · {e.actor}
              <p>
                {new Date(e.ts * 1000).toLocaleDateString("en-GB", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                {clock(e.ts)} IST · {e.note}
              </p>
            </article>
          ))}
      </div>
    </dialog>
  );
}
function App() {
  const [tool, setTool] = useState<Tool>("Trips"),
    [incident, setIncident] = useState<number>(),
    [staleOnly, filterStale] = useState(false);
  const yardTime = useRef(new Map<string, number>());
  const [s, set] = useState<Fleet>(),
    [online, live] = useState(false),
    [error, fail] = useState(""),
    [page, go] = useState(4),
    [selected, choose] = useState(""),
    [drawer, show] = useState(false),
    [filter, by] = useState(0),
    [query, search] = useState(""),
    [sort, order] = useState("Vehicle"),
    [dir, flip] = useState(1),
    [ticket, stage] = useState("Outstanding"),
    [menu, toggle] = useState(false);
  useEffect(() => {
    let busy = false,
      ws: WebSocket,
      ok = false;
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const r = await request("/api/state", {
          signal: AbortSignal.timeout(4500),
        });
        if (!r.ok) throw Error();
        set(await r.json());
        ok = true;
        live(interview || ws.readyState === 1);
      } catch {
        ok = false;
        live(false);
        set((old) => old && { ...old, now: Math.floor(Date.now() / 1000) });
      } finally {
        busy = false;
      }
    }
    function connect() {
      ws = new WebSocket(location.origin.replace("http", "ws") + "/stream");
      ws.onopen = load;
      ws.onmessage = load;
      ws.onclose = () => {
        live(false);
        setTimeout(connect, 2000);
      };
    }
    if (!interview) connect();
    else window.addEventListener("truckpulse:update", load);
    load();
    const interval = setInterval(load, interview ? 1000 : 4000);
    window.onunhandledrejection = (e) => {
      fail(e.reason.message);
      setTimeout(() => fail(""), 5000);
    };
    const timeout = setTimeout(() => {
      if (!ok) fail("Waiting for fleet service…");
    }, 5000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
      window.removeEventListener("truckpulse:update", load);
    };
  }, []);
  function select(tool: Tool, num?: number) {
    setTool(tool);
    setIncident(num);
    const item = s?.tickets.find((t) => t.num === num);
    if (item) choose(item.id);
    show(false);
    go(5);
  }
  function open(id: string) {
    choose(id);
    show(true);
  }
  if (s && !s.fleet.length) return <main>No seeded vehicles available.</main>;
  if (!s) return <main>{error || "Connecting to fleet…"}</main>;
  const all = s.fleet.map((v) => enrich(v, s));
  const current = all.find((v) => v.id === selected);
  const groups = [
    all,
    all.filter((v) => !v.lost && v.gps!.speed > 1),
    all.filter((v) => v.level !== 0),
    all.filter((v) => v.tickets.some((t) => t.status !== "Closed")),
  ];
  const issues = groups[2]
    .slice()
    .sort((a, b) => [3, 1, 0, 2][a.level] - [3, 1, 0, 2][b.level]);
  const values = (v: Vehicle): Record<string, number | string> => ({
    Vehicle: v.id,
    Route: v.route,
    Status: v.level,
    Speed: v.lost ? -1 : v.gps!.speed,
    Coolant: v.stale ? -1 : v.engine!.coolant,
    "Oil pressure": v.stale ? -1 : v.engine!.oil,
    Battery: v.stale ? -1 : v.engine!.battery,
    Health: v.health ?? -1,
    "Last fix": v.gps?.ts || 0,
  });
  const rows = groups[filter]
    .filter((v) => !staleOnly || v.stale || v.lost)
    .filter((v) =>
      (v.id + " " + v.route).toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => {
      const x = values(a)[sort],
        y = values(b)[sort];
      return (
        dir *
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "en", { numeric: true }))
      );
    });
  const visibleIssues = issues.filter((v) => rows.includes(v));
  const pending = s.tickets.filter(
    (t) =>
      ticket === "All" ||
      (ticket === "Outstanding" ? t.status !== "Closed" : t.status === ticket),
  );
  const latest = Math.max(...all.map((v) => v.engine?.ts || 0));
  return (
    <>
      <aside className={menu ? "expanded" : ""}>
        <div className="brand">
          <Activity />
          Truck<span>Pulse</span>
        </div>
        <label>Workspace</label>
        {[4, 0, 1, 5, 2, 3].map((i) => {
          const p = pages[i];
          const Icon = nav[i];
          return (
            <button
              key={p}
              className={page === i ? "active" : ""}
              onClick={() => {
                go(i);
                toggle(false);
              }}
            >
              <Icon />
              {p}
            </button>
          );
        })}
        <div className="profile">
          <b>FD</b>
          <div>
            Fleet dispatcher<small>Bengaluru · IST</small>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="veil"
          aria-label="Close navigation"
          onClick={() => toggle(false)}
        />
      )}
      <main className={page === 4 ? "immersive" : ""}>
        <header>
          <button
            className="hamb"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <button
            className="wordmark"
            aria-label="TruckPulse home"
            onClick={() => go(4)}
          >
            <Box />
            TruckPulse
          </button>
          <h1>{pages[page]}</h1>
          <div className="ml-auto flex items-center gap-3">
            <span
              className={"badge tone" + (online && s.now - latest < 10 ? 0 : 2)}
            >
              <i />
              {!online
                ? "Reconnecting"
                : s.now - latest >= 10
                  ? "Feed stale"
                  : interview
                    ? "Live demo"
                    : "Connected"}
            </span>
            <small>Last sync {clock(latest)} IST</small>
          </div>
        </header>
        {error && error[0] !== "W" && <div role="alert">{error}</div>}
        <div className="body">
          {page === 4 && (
            <Depot
              timeline={yardTime.current}
              fleet={all}
              issues={issues}
              s={s}
              selected={selected}
              choose={choose}
              open={open}
              go={go}
              filter={filter}
              by={by}
              groups={groups}
              map={() => go(0)}
            />
          )}
          {page !== 2 && page !== 4 && (
            <div className="context">
              <span>
                <Radio />
                Simulated telemetry
              </span>
              <small>
                {interview ? "Browser demo · Resets on reload" : "via Traccar"}
              </small>
            </div>
          )}
          {page === 5 && (
            <Operations
              s={s}
              fleet={all}
              tool={tool}
              select={select}
              num={incident}
              open={open}
              v={current ?? all[0]}
              choose={choose}
            />
          )}
          {page === 0 && (
            <>
              <div className="cards">
                {[
                  "Total vehicles",
                  "Moving",
                  "Needs attention",
                  "Open work",
                ].map((name, i) => {
                  const Icon = [Truck, Activity, TriangleAlert, ClipboardList][
                    i
                  ];
                  return (
                    <button
                      key={name}
                      aria-pressed={filter === i}
                      onClick={() => {
                        filterStale(false);
                        by(filter === i ? 0 : i);
                      }}
                    >
                      <span className={"tile tone" + [0, 0, 1, 3][i]}>
                        <Icon />
                      </span>
                      <div>
                        {name}
                        <strong>{groups[i].length}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="opsLinks">
                <button
                  aria-pressed={staleOnly}
                  onClick={() => {
                    by(0);
                    filterStale(!staleOnly);
                  }}
                >
                  Stale data only
                </button>
                <button onClick={() => select("Trips")}>Trip history</button>
                <button onClick={() => select("Efficiency")}>
                  Efficiency reports
                </button>
                <button onClick={() => select("Data quality")}>
                  Data quality
                </button>
              </div>
              <div className="split">
                <FleetMap vehicles={rows} selected={selected} open={open} />
                <section className="panel queue">
                  <h2>
                    <TriangleAlert />
                    Attention queue
                    <span className="count">{visibleIssues.length}</span>
                  </h2>
                  <div className="scroll">
                    {!visibleIssues.length && <p>No vehicles need attention</p>}
                    {visibleIssues.map((v) => {
                      const t =
                        v.active.find((t) => t.fault !== "GPS loss") ||
                        v.active[0];
                      const Icon =
                        v.stale || v.lost
                          ? RadioTower
                          : v.level === 2
                            ? OctagonAlert
                            : TriangleAlert;
                      return (
                        <button
                          key={v.id}
                          className={v.id === selected ? "picked" : ""}
                          onClick={() => open(v.id)}
                        >
                          <span className={"tile tone" + v.level}>
                            <Icon />
                          </span>
                          <div>
                            <b>{v.id}</b>
                            <small>
                              {v.stale
                                ? "Engine data stale"
                                : t?.fault || "GPS loss"}{" "}
                              · {v.route}
                            </small>
                          </div>
                          <div className="ml-auto text-right">
                            <Badge v={v} />
                            <small>
                              {v.stale || v.lost
                                ? clock(v.gps?.ts) + " IST"
                                : t?.fault === "Battery"
                                  ? v.engine?.battery + " V"
                                  : t?.fault === "Oil pressure"
                                    ? v.engine?.oil + " bar"
                                    : v.engine?.coolant + " °C"}
                            </small>
                          </div>
                          <ChevronRight />
                        </button>
                      );
                    })}
                  </div>
                  <footer>
                    <button onClick={() => go(1)}>
                      View maintenance <ChevronRight />
                    </button>
                  </footer>
                </section>
              </div>
              <section className="panel table">
                <h2>
                  Vehicles <span className="count">{rows.length}</span>
                  <div className="find ml-auto">
                    <Search />
                    <input
                      type="search"
                      aria-label="Search vehicles"
                      placeholder="Search ID or route"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </div>
                </h2>
                <div className="overflow-auto">
                  <table>
                    <thead>
                      <tr>
                        {Object.keys(values(all[0])).map((k) => {
                          const Icon =
                            sort !== k
                              ? ArrowUpDown
                              : dir === 1
                                ? ArrowUp
                                : ArrowDown;
                          return (
                            <th key={k}>
                              <button
                                onClick={() => {
                                  flip(sort === k ? -dir : 1);
                                  order(k);
                                }}
                              >
                                {k}
                                <Icon />
                              </button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((v) => (
                        <tr
                          key={v.id}
                          className={v.id === selected ? "picked" : ""}
                          onClick={() => open(v.id)}
                        >
                          <td>
                            <button>
                              <Truck />
                              {v.id}
                            </button>
                          </td>
                          <td>{v.route}</td>
                          <td>
                            <Badge v={v} />
                          </td>
                          <td>
                            {v.lost ? "—" : Math.round(v.gps!.speed) + " km/h"}
                          </td>
                          <td>{v.stale ? "—" : v.engine!.coolant + " °C"}</td>
                          <td>{v.stale ? "—" : v.engine!.oil + " bar"}</td>
                          <td>{v.stale ? "—" : v.engine!.battery + " V"}</td>
                          <td>
                            <div className="meter">
                              <div>
                                <i
                                  style={{
                                    width: (v.health || 0) + "%",
                                    background: colors[v.level],
                                  }}
                                />
                              </div>
                              {v.health ?? "—"}
                            </div>
                          </td>
                          <td>{clock(v.gps?.ts)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!rows.length && <p>No matching vehicles</p>}
              </section>
            </>
          )}
          {page === 1 && (
            <section className="panel">
              <h2>
                Tickets <span className="count">{pending.length}</span>
                <select
                  aria-label="Ticket status"
                  className="ml-auto"
                  value={ticket}
                  onChange={(e) => stage(e.target.value)}
                >
                  {["Outstanding", "All", ...steps].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </h2>
              <div className="opsLinks">
                <button onClick={() => select("Workshop")}>
                  Plan workshop
                </button>
                <button onClick={() => select("Shift handover")}>
                  Shift handover
                </button>
              </div>
              {pending.map((t) => (
                <div className="maintenanceRow" key={t.num}>
                  <button className="entry" onClick={() => open(t.id)}>
                    <b>
                      #{t.num} · {t.id}
                    </b>
                    {t.fault}
                    <span className={"badge tone" + (t.active ? 2 : 0)}>
                      {t.active ? "Active" : "Recovered"}
                    </span>
                    <span className="ml-auto">
                      {t.owner || "Unassigned"} · {t.status}
                    </span>
                    <ChevronRight />
                  </button>
                  <button onClick={() => select("Incidents", t.num)}>
                    Replay #{t.num}
                  </button>
                </div>
              ))}
              {!pending.length && <p>No tickets in this view</p>}
            </section>
          )}
          {page === 2 && <Lab />}
          {page === 3 && (
            <section className="panel">
              <h2>
                Scenario controls
                <button
                  className="ml-auto"
                  onClick={() =>
                    confirm(
                      "Erase seeded tickets and telemetry and restore normal readings?",
                    ) && send("/api/reset")
                  }
                >
                  <RotateCcw />
                  Reset demo
                </button>
              </h2>
              <p>
                Simulation only · Changes affect sensor readings. Mechanical
                alerts require three readings. Recovery takes five. GPS expires
                after 10 s. A brief spike clears automatically.
              </p>
              {all.map((v) => (
                <div className="entry" key={v.id}>
                  <b>{v.id}</b>
                  <Badge v={v} />
                  <small>
                    {v.route}
                    <br />
                    Seed {v.seed} ·{" "}
                    {v.changed ? ist(v.changed) + " IST" : "Initial state"}
                  </small>
                  <div className="ml-auto">
                    <Scenario v={v} inspect={() => open(v.id)} />
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </main>
      {drawer && current && (
        <Detail v={current} s={s} select={select} close={() => show(false)} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
