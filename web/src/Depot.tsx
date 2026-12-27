import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Minus,
  RotateCw,
  RotateCcw,
  House,
  Maximize,
  Minimize,
  ChevronRight,
  ChevronLeft,
  Truck,
  Radio,
  TriangleAlert,
  ClipboardList,
  MapPinned,
  Warehouse,
  PanelBottomOpen,
} from "lucide-react";
import { Fleet, Vehicle, clock, statuses, steps } from "./domain";
import { model, positions } from "./depotModel";
import { renderYard } from "./renderYard";
const initial = {
  yaw: Math.PI / 4,
  zoom: 1,
  x: 0,
  y: 0,
  targetX: 0,
  targetZ: 0,
};
export function Depot({
  fleet,
  issues,
  s,
  selected,
  choose,
  open,
  go,
  filter,
  by,
  groups,
  map,
}: {
  fleet: Vehicle[];
  issues: Vehicle[];
  s: Fleet;
  selected: string;
  choose: (id: string) => void;
  open: (id: string) => void;
  go: (n: number) => void;
  filter: number;
  by: (n: number) => void;
  groups: Vehicle[][];
  map: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [focus, toggle] = useState(false),
    [tab, setTab] = useState(0),
    [sheet, setSheet] = useState(false);
  const view = useRef({ ...initial });
  const draw = useRef<(fast?: boolean) => void>(() => {});
  const signature = fleet.map((v) => v.id + v.level + v.lost).join(",");
  const current = fleet.find((v) => v.id === selected) ?? issues[0] ?? fleet[0];
  const index = fleet.indexOf(current);
  const ticket =
    current.active[0] ??
    current.tickets.find((t) => t.status !== "Closed") ??
    current.tickets[0];
  function update(params: Partial<typeof initial>) {
    Object.assign(view.current, params);
    draw.current();
  }
  function zoom(factor: number) {
    update({ zoom: Math.max(0.39, Math.min(2.9, view.current.zoom * factor)) });
  }
  function center(i: number) {
    const [targetX, targetZ] = positions[i];
    choose(fleet[i].id);
    update({ zoom: 1.24, x: 0, y: 0, targetX, targetZ });
  }
  const select = useRef(open);
  select.current = open;
  useEffect(() => {
    const el = canvas.current!,
      parts = model(fleet);
    let pick: (x: number, y: number) => number = () => -1,
      frame = 0;
    draw.current = (fast = false) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (el.clientWidth && el.clientHeight)
          pick = renderYard(el, parts, fleet, view.current, fast);
      });
    };
    const resize = new ResizeObserver(() => draw.current());
    resize.observe(el);
    let drag: { x: number; y: number; dx: number; dy: number } | undefined;
    const hit = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return pick(e.clientX - r.left, e.clientY - r.top);
    };
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      drag = {
        x: e.clientX,
        y: e.clientY,
        dx: view.current.x,
        dy: view.current.y,
      };
    };
    el.onpointermove = (e) => {
      if (!drag) {
        const v = fleet[hit(e)];
        el.style.cursor = v ? "pointer" : "grab";
        el.title = v ? v.id + " · " + v.route : "Drag to pan";
        return;
      }
      view.current.x = drag.dx + (e.clientX - drag.x) / el.clientWidth;
      view.current.y = drag.dy + (e.clientY - drag.y) / el.clientHeight;
      draw.current(true);
    };
    el.onpointerup = (e) => {
      const v = fleet[hit(e)];
      if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5 && v)
        select.current(v.id);
      drag = undefined;
      draw.current();
    };
    el.onpointercancel = () => {
      drag = undefined;
      draw.current();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("wheel", wheel);
      el.onpointerdown =
        el.onpointerup =
        el.onpointermove =
        el.onpointercancel =
          null;
    };
  }, [signature]);
  const items = tab === 0 ? issues : tab === 1 ? groups[filter] : groups[3];
  return (
    <div className={"depot " + (focus ? "uncluttered" : "")}>
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="3D fleet depot. Drag to pan, use arrow keys to rotate and zoom, or select a vehicle from the fleet list."
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            update({
              yaw:
                view.current.yaw +
                ((e.key === "ArrowRight" ? 1 : -1) * Math.PI) / 8,
            });
          if (e.key === "ArrowUp" || e.key === "ArrowDown")
            zoom(e.key === "ArrowUp" ? 1.2 : 1 / 1.2);
          if (e.key === "Home") update(initial);
        }}
      />
      <div className="yardStats">
        {["Total vehicles", "Moving", "Needs attention", "Open work"].map(
          (name, i) => {
            const Icon = [Truck, Radio, TriangleAlert, ClipboardList][i];
            return (
              <button
                key={name}
                aria-pressed={filter === i}
                onClick={() => {
                  by(i);
                  setTab(1);
                  setSheet(true);
                }}
              >
                <span>
                  <Icon />
                </span>
                <div>
                  {name}
                  <strong>{groups[i].length}</strong>
                  <small>
                    {
                      [
                        "Bengaluru · IN",
                        "fresh GPS fixes",
                        "faults or gaps",
                        "with tickets",
                      ][i]
                    }
                  </small>
                </div>
              </button>
            );
          },
        )}
      </div>
      <div className="yardLeft">
        <section>
          <b>Fleet overview</b>
          <p>Simulated telemetry · Traccar</p>
          <small>Depot positions are illustrative.</small>
          <button onClick={map}>
            <MapPinned />
            View GPS map
            <ChevronRight />
          </button>
        </section>
        <section>
          <b>Fleet health</b>
          {["Healthy", "Warning", "Critical", "Unknown"].map((name, i) => {
            const n = fleet.filter((v) => v.level === i).length;
            return (
              <div className="healthLine" key={name}>
                <div>
                  {name}
                  <em>
                    {n}/{fleet.length}
                  </em>
                </div>
                <div className="bar">
                  <i
                    style={{
                      width: (n / fleet.length) * 100 + "%",
                      background: ["#24aa71", "#eca42a", "#e55950", "#8193ad"][
                        i
                      ],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </section>
        <section>
          <b>Recent activity</b>
          {s.events.slice(0, 3).map((e) => (
            <div className="eventLine" key={e.seq}>
              <small>{clock(e.ts)}</small>
              <span>
                {s.tickets.find((t) => t.num === e.num)?.id} · {e.action}
              </span>
            </div>
          ))}
          {!s.events.length && <p>No events yet</p>}
        </section>
      </div>
      <div className="yardCamera">
        {(
          [
            [Plus, "Zoom in", () => zoom(1.2)],
            [Minus, "Zoom out", () => zoom(1 / 1.2)],
            [
              RotateCcw,
              "Rotate left",
              () => update({ yaw: view.current.yaw - Math.PI / 8 }),
            ],
            [
              RotateCw,
              "Rotate right",
              () => update({ yaw: view.current.yaw + Math.PI / 8 }),
            ],
            [House, "Reset camera", () => update(initial)],
            [
              focus ? Minimize : Maximize,
              focus ? "Show panels" : "Hide panels",
              () => toggle(!focus),
            ],
          ] as const
        ).map(([Icon, title, onClick]) => (
          <button
            key={title}
            title={title}
            aria-label={title}
            onClick={onClick}
          >
            <Icon />
          </button>
        ))}
      </div>
      <section className="yardRight">
        <div className="unitHeading">
          <span>
            <Warehouse />
          </span>
          <div>
            <label>Fleet depot · Bengaluru</label>
            <strong>
              {current.id} · {current.route}
            </strong>
          </div>
          <button
            aria-label="Previous vehicle"
            onClick={() => center((index + fleet.length - 1) % fleet.length)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next vehicle"
            onClick={() => center((index + 1) % fleet.length)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="tags">
          <span className={"tone" + current.level}>
            {statuses[current.level]}
          </span>
          <span>{current.lost ? "GPS stale" : "GPS online"}</span>
          <span>{current.paused ? "Paused" : "Simulated"}</span>
        </div>
        <div className="readings">
          {[
            [
              "Health",
              current.health !== null ? current.health + " / 100" : "Unknown",
            ],
            [
              "Speed",
              current.lost ? "—" : current.gps!.speed.toFixed(1) + " km/h",
            ],
            ["Coolant", current.stale ? "—" : current.engine?.coolant + " °C"],
            [
              "Oil pressure",
              current.stale ? "—" : current.engine?.oil + " bar",
            ],
          ].map(([label, value]) => (
            <div key={label}>
              {label}
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <label>Diagnostics</label>
        <div className="eventLine">
          Battery<em>{current.stale ? "—" : current.engine?.battery + " V"}</em>
        </div>
        <div className="eventLine">
          Engine speed
          <em>{current.stale ? "—" : current.engine?.rpm + " rpm"}</em>
        </div>
        <div className="eventLine">
          Last GPS fix<em>{clock(current.gps?.ts)} IST</em>
        </div>
        <div className="row">
          <button onClick={() => center(index)}>Locate in depot</button>
          <button className="primary" onClick={() => open(current.id)}>
            Inspect truck
            <ChevronRight />
          </button>
        </div>
      </section>
      <section className={"yardList " + (sheet ? "raised" : "")}>
        <div className="row">
          {["Attention", "Fleet", "Tickets"].map((name, i) => (
            <button
              className={tab === i ? "on" : ""}
              key={i}
              onClick={() => {
                setTab(i);
                setSheet(true);
              }}
            >
              {name}{" "}
              <em>
                {[issues.length, groups[filter].length, groups[3].length][i]}
              </em>
            </button>
          ))}
          <button
            className="sheet"
            aria-label="Toggle fleet list"
            onClick={() => setSheet(!sheet)}
          >
            <PanelBottomOpen />
          </button>
        </div>
        <div className="yardRows">
          {items.map((v) => (
            <button
              key={v.id}
              className={v === current ? "chosenUnit" : ""}
              onClick={() => {
                center(fleet.indexOf(v));
                setSheet(false);
              }}
            >
              <span className={"tone" + v.level}>
                <Truck />
              </span>
              <div>
                <b>{v.id}</b>
                <small>{v.route}</small>
              </div>
              <small>
                {tab === 2
                  ? v.tickets.find((t) => t.status !== "Closed")?.status
                  : v.stale
                    ? "Stale"
                    : (v.active[0]?.fault ??
                      (v.lost ? "GPS stale" : "Healthy"))}
              </small>
              <ChevronRight />
            </button>
          ))}
          {!items.length && <p>No matching vehicles</p>}
        </div>
        <button className="queueAction" onClick={() => open(current.id)}>
          Inspect {current.id} <ChevronRight />
        </button>
      </section>
      <section className="yardBottom">
        <div>
          <b>Maintenance tracking</b>
          <small>
            {current.id} ·{" "}
            {ticket ? "#" + ticket.num + " " + ticket.fault : "No tickets"}
          </small>
          <div className="progressTrack">
            {steps.map((step, i) => (
              <div
                key={step}
                className={
                  ticket && steps.indexOf(ticket.status) >= i ? "reached" : ""
                }
              >
                <i />
                {step}
              </div>
            ))}
          </div>
        </div>
        <div>
          <label>{ticket?.status ?? "No incident"}</label>
          <p>{ticket?.owner || "Unassigned"}</p>
          <button onClick={() => (ticket ? open(current.id) : go(3))}>
            {ticket ? "View ticket" : "Simulator"} <ChevronRight />
          </button>
        </div>
      </section>
    </div>
  );
}
