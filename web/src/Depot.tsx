import { interview } from "./domain";
import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  Zap,
  Thermometer,
  Droplet,
  WifiOff,
  CirclePause,
  Forklift,
  Navigation,
  SlidersHorizontal,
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
  Layers,
  Scan,
  PanelBottomOpen,
} from "lucide-react";
import {
  Fleet,
  Vehicle,
  clock,
  scenarios,
  send,
  statuses,
  steps,
} from "./domain";
import { bays, hold, indicators, offsets, pose } from "./yardMotion";
import { bayNumber } from "./industrialSite";
import { renderer } from "./renderYard";
const scenarioOptions = scenarios.map((name) => (
  <option key={name} value={name}>
    {name === "Normal"
      ? "Normal readings"
      : name === "Spike"
        ? "Brief spike"
        : name}
  </option>
));
const initial = {
  yaw: 0.635,
  cutaway: false,
  zoom: 0.79,
  x: -0.018,
  y: 0,
  targetX: 0,
  targetZ: -5.2,
};
export function Depot({
  timeline,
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
  timeline: Map<string, number>;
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
  // Only restore panels that the site camera itself collapsed.
  const restorePanels = useRef(false);
  const [cutaway, setCutaway] = useState(false);
  const transition = useRef<{ from: typeof initial; start: number } | null>(
    null,
  );
  const drawn = useRef({ ...initial });
  const [playing, play] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState("");
  const tags = useRef<(HTMLDivElement | null)[]>([]);
  const [phases, setPhases] = useState<string[]>([]);
  const signature = fleet.map((v) => v.id).join(",");
  const signals = fleet.map(indicators);
  const pendingIds = new Set(
    fleet.filter((_, i) => signals[i].some((s) => s.pending)).map((v) => v.id),
  );
  const latest = useRef({ fleet, signals, playing, rate, follow, open });
  latest.current = { fleet, signals, playing, rate, follow, open };
  const dirty = useRef(true);
  useEffect(() => {
    dirty.current = true;
  }, [fleet, playing, rate, follow, focus]);
  const current = fleet.find((v) => v.id === selected) ?? issues[0] ?? fleet[0];
  const index = fleet.indexOf(current);
  const pending = pendingIds.has(current.id);
  const ticket =
    current.active[0] ??
    current.tickets.find((t) => t.status !== "Closed") ??
    current.tickets[0];
  function update(
    params: Partial<typeof initial>,
    mode: "manual" | "preset" | "overview" = "manual",
  ) {
    const glide = mode !== "manual" || params === initial;
    transition.current =
      glide && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? { from: { ...drawn.current }, start: performance.now() }
        : null;
    if (params.cutaway !== undefined) setCutaway(params.cutaway);
    Object.assign(view.current, params);
    if (params === initial) setFollow("");
    if (mode !== "overview" && glide && restorePanels.current) {
      toggle(false);
      restorePanels.current = false;
    }
    dirty.current = true;
  }
  function zoom(factor: number) {
    const min = (canvas.current?.clientWidth ?? 0) < 740 ? 0.18 : 0.35;
    update({ zoom: Math.max(min, Math.min(2.9, view.current.zoom * factor)) });
  }
  function center(i: number) {
    const id = fleet[i].id;
    choose(id);
    setFollow(id);
    update(
      { zoom: 1.24, x: -0.03, y: 0, yaw: Math.PI / 4, cutaway: false },
      "preset",
    );
  }
  function dockCamera() {
    setFollow("");
    choose(current.id);
    update(
      {
        yaw: 2.22,
        cutaway: true,
        targetX: bays[index],
        targetZ: -9.6,
        zoom: 1.75,
        x: -0.02,
        y: 0.025,
      },
      "preset",
    );
  }
  function siteCamera() {
    setFollow("");
    const narrow = (canvas.current?.clientWidth ?? 0) < 740;
    const restore = restorePanels.current || !focus;
    update(
      {
        ...initial,
        zoom: narrow ? 0.18 : 0.37,
        x: narrow ? -0.05 : -0.025,
        yaw: 0.38,
        targetZ: 2,
        y: 0.035,
      },
      "overview",
    );
    restorePanels.current = restore;
    toggle(true);
  }
  function changeScenario(scenario: string) {
    center(index);
    send("/api/control/" + current.id + "/" + encodeURIComponent(scenario));
  }
  useEffect(() => {
    const el = canvas.current!;
    const scene = renderer(el);
    let wasPlaying = false;
    let frame = 0,
      last = 0,
      time = 0,
      phaseKey = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const state = latest.current;
      if (document.hidden || !el.clientWidth || !el.clientHeight) {
        last = 0;
        return;
      }
      if (!dirty.current && (!state.playing || now - last < 32)) return;
      const delta =
        last && state.playing && wasPlaying
          ? Math.min((now - last) / 1000, 0.12) * state.rate
          : 0;
      last = now;
      wasPlaying = state.playing;
      time += delta;
      dirty.current = false;
      const poses = state.fleet.map((v, i) => {
        const seconds =
          (timeline.get(v.id) ?? offsets[i]) + (hold(v) ? 0 : delta);
        timeline.set(v.id, seconds);
        return pose(bays[i], seconds);
      });
      const tracked = state.fleet.findIndex((v) => v.id === state.follow);
      const viewNow = view.current;
      if (tracked >= 0) {
        const truck = poses[tracked].truck;
        viewNow.targetX = truck.x;
        viewNow.targetZ = truck.z;
      }
      const move = transition.current;
      const camera = drawn.current;
      Object.assign(camera, viewNow);
      if (move) {
        const t = Math.max(0, Math.min(1, (now - move.start) / 630));
        const mix = t * t * (3 - 2 * t);
        for (const key of [
          "targetX",
          "targetZ",
          "x",
          "y",
          "zoom",
          "yaw",
        ] as const) {
          const delta = viewNow[key] - move.from[key];
          const dist =
            key === "yaw"
              ? Math.atan2(Math.sin(delta), Math.cos(delta))
              : delta;
          camera[key] = move.from[key] + mix * dist;
        }
        if (t >= 1) transition.current = null;
        else dirty.current = true;
      }
      const points = scene.render(
        camera,
        !!drag || !!transition.current,
        state.fleet,
        poses,
        state.signals,
        time,
      );
      const labels = poses.map((p, i) => hold(state.fleet[i]) || p.phase);
      if (labels.join() !== phaseKey) {
        phaseKey = labels.join();
        setPhases(labels);
      }
      const width = el.clientWidth;
      const height = el.clientHeight;
      points.forEach(({ left, top, show }, i) => {
        const tag = tags.current[i];
        if (!tag) return;
        tag.hidden =
          !show ||
          (camera.zoom < 0.55 && !state.signals[i].length) ||
          left < 0 ||
          left > width ||
          top < 0 ||
          top > height;
        if (!tag.hidden) {
          // Keep the full fault text clear of the camera rail even as
          // a truck passes near the edge of the usable viewport.
          const rail =
            width < 741
              ? width - 52
              : width < 951 || height <= 660
                ? width - 58
                : width - Math.min(358, Math.max(276, width * 0.24)) - 78;
          const inset = width < 1150 ? 76 : 92;
          const maxX = top < 490 && left < rail ? rail : width;
          const shift = Math.max(
            -inset + 8,
            Math.min(
              inset - 8,
              Math.max(inset - left, Math.min(0, maxX - left - inset)),
            ),
          );
          tag.style.setProperty("--tag-offset", Math.round(shift) + "px");
          tag.style.transform =
            "translate3d(" +
            Math.round(left) +
            "px," +
            Math.round(top) +
            "px,0) translate(-50%, -100%)";
        }
      });
    };
    const resize = new ResizeObserver(() => {
      dirty.current = true;
    });
    resize.observe(el);
    frame = requestAnimationFrame(tick);
    let drag: { x: number; y: number; dx: number; dy: number } | undefined;
    const hit = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return scene.pick(e.clientX - r.left, e.clientY - r.top);
    };
    el.onpointerdown = (e) => {
      if (transition.current) {
        Object.assign(view.current, drawn.current);
        transition.current = null;
      }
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
        const v = latest.current.fleet[hit(e)];
        el.style.cursor = v ? "pointer" : "grab";
        el.title = v ? v.id + " · " + v.route : "Drag to pan";
        return;
      }
      view.current.x = drag.dx + (e.clientX - drag.x) / el.clientWidth;
      view.current.y = drag.dy + (e.clientY - drag.y) / el.clientHeight;
      setFollow("");
      dirty.current = true;
    };
    el.onpointerup = (e) => {
      const v = latest.current.fleet[hit(e)];
      if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5 && v) {
        if (latest.current.follow !== v.id) setFollow("");
        latest.current.open(v.id);
      }
      drag = undefined;
      dirty.current = true;
    };
    el.onpointercancel = () => {
      drag = undefined;
      dirty.current = true;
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
      {fleet.map((v, i) => {
        const signs = signals[i];
        const critical = signs.some(
          (s) => s.kind === "heat" || s.kind === "oil",
        );
        const phase = phases[i];
        const travelling = phase === "Reversing" || phase === "Departing";
        const Icon = hold(v)
          ? CirclePause
          : travelling
            ? Navigation
            : phase === "Loading" || phase === "Unloading"
              ? Forklift
              : Truck;
        return (
          <div
            key={v.id}
            ref={(el) => {
              tags.current[i] = el;
            }}
            data-truck={v.id}
            data-phase={phase}
            className={"yardTag" + (signs.length ? " faultTag" : "")}
            style={{
              color: signs[0]?.color,
              paddingBottom: critical ? 58 : 37,
            }}
          >
            {signs.map(({ kind, text, color }) => {
              const Symbol =
                kind === "battery"
                  ? Zap
                  : kind === "heat"
                    ? Thermometer
                    : kind === "oil"
                      ? Droplet
                      : kind === "gps"
                        ? WifiOff
                        : CirclePause;
              return (
                <span
                  key={text}
                  style={{ background: color }}
                  data-effect={kind}
                >
                  <Symbol />
                  {v.id} · {text}
                </span>
              );
            })}
            {!signs.length && (v === current || travelling || hold(v)) && (
              <span>
                <Icon />
                {v.id} · {phase}
              </span>
            )}
          </div>
        );
      })}
      <section className="yardPlayback" aria-label="Depot animation">
        <button
          onClick={() => play(!playing)}
          aria-label={playing ? "Pause animation" : "Play animation"}
          title={playing ? "Pause animation only" : "Play animation"}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <div>
          <b>{playing ? "Yard motion" : "Yard paused"}</b>
          <small>Illustrative</small>
        </div>
        <button
          onClick={() => setRate(rate === 1 ? 2 : rate === 2 ? 0.5 : 1)}
          aria-label="Change animation speed"
          title="Change animation speed"
        >
          {rate}×
        </button>
      </section>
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
          <p>
            {interview
              ? "Simulated fleet · Browser demo"
              : "Simulated telemetry · Traccar"}
          </p>
          <small>
            {interview
              ? "Reload to reset your session."
              : "Yard motion is illustrative."}
          </small>
          <button onClick={map}>
            <MapPinned />
            View GPS map
            <ChevronRight />
          </button>
        </section>
        <section>
          <b>Confirmed fleet health</b>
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
            [Forklift, "Watch loading bay", dockCamera],
            [
              Layers,
              cutaway ? "Show warehouse roofs" : "Show warehouse interior",
              () => update({ cutaway: !cutaway }),
            ],
            [Scan, "View entire depot", siteCamera],
            [House, "Reset camera", () => update(initial)],
            [
              focus ? Minimize : Maximize,
              focus ? "Show panels" : "Hide panels",
              () => {
                restorePanels.current = false;
                toggle(!focus);
              },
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
          <span
            className={
              "tone" + (pending && current.level === 0 ? 1 : current.level)
            }
            title={
              pending
                ? "A sensor crossed its threshold. Confirmation requires repeated readings."
                : undefined
            }
          >
            {pending && current.level === 0
              ? "Unconfirmed"
              : statuses[current.level]}
          </span>
          <span title={"Last GPS fix " + clock(current.gps?.ts) + " IST"}>
            {current.lost ? "GPS stale" : "GPS online"}
          </span>
          <span>{current.paused ? "Paused" : "Simulated"}</span>
        </div>
        <div className="readings">
          {[
            [
              "Confirmed health",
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
        <div className="yardScenario">
          <label htmlFor="yardScenario">
            <SlidersHorizontal /> Simulate
          </label>
          <select
            id="yardScenario"
            aria-label={"Simulate fault on " + current.id}
            value={current.scenario}
            onChange={(e) => changeScenario(e.target.value)}
          >
            {scenarioOptions}
          </select>
          {current.paused && (
            <button onClick={() => changeScenario("Resume")}>Resume</button>
          )}
        </div>
        <div className="eventLine">
          Battery<em>{current.stale ? "—" : current.engine?.battery + " V"}</em>
        </div>
        <div className="eventLine">
          Engine speed
          <em>{current.stale ? "—" : current.engine?.rpm + " rpm"}</em>
        </div>
        <div className="eventLine">
          <button
            className="watchBay"
            aria-label="Bay camera"
            onClick={dockCamera}
            title="Watch this loading bay"
          >
            <Forklift />
            Bay camera · {bayNumber(bays[index])}
          </button>
          <em>{phases[index]}</em>
        </div>
        <div className="row">
          <button
            aria-pressed={follow === current.id}
            onClick={() =>
              follow === current.id ? setFollow("") : center(index)
            }
          >
            {follow === current.id ? "Stop following" : "Follow truck"}
          </button>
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
              <span
                className={
                  "tone" + (pendingIds.has(v.id) && v.level === 0 ? 1 : v.level)
                }
              >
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
                      (v.lost
                        ? "GPS stale"
                        : pendingIds.has(v.id)
                          ? "Unconfirmed"
                          : "Healthy"))}
              </small>
              <ChevronRight />
            </button>
          ))}
          {!items.length && <p>No matching vehicles</p>}
        </div>
        <div className="compactActions">
          <select
            aria-label={"Simulate on " + current.id}
            value={current.scenario}
            onChange={(e) => {
              changeScenario(e.target.value);
              setSheet(false);
            }}
          >
            {scenarioOptions}
          </select>
          <button className="queueAction" onClick={() => open(current.id)}>
            Inspect {current.id} <ChevronRight />
          </button>
        </div>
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
