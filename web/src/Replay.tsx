import { interview, request } from "./domain";
import { useEffect, useState, useMemo } from "react";
import { Pause, Play, RefreshCw, FileDown } from "lucide-react";
import { Fleet, Vehicle, Ticket, clock } from "./domain";
import { ist, epoch, routeSegments, type Timeline } from "./operations";
import { workshopPDF } from "./handover";

export function Replay({
  s,
  v,
  t,
  open,
  review,
}: {
  s: Fleet;
  v: Vehicle;
  t?: Ticket;
  open: (id: string) => void;
  review: (n: number) => void;
}) {
  const [start, setStart] = useState(() =>
    ist(s.now - 900)
      .slice(0, 16)
      .replace(" ", "T"),
  );
  const [minutes, setMinutes] = useState(15);
  const [refresh, reload] = useState(0);
  const [data, show] = useState<Timeline>();
  const [failed, fail] = useState(false),
    [playing, play] = useState(false);
  const [cursor, seek] = useState(0);
  const alerts = s.events.filter(
    (ev) =>
      ev.num === t?.num && ev.actor === "Rules" && ev.action !== "Recovered",
  );
  const [choice, choose] = useState<number>();
  const alert = alerts.find((ev) => ev.seq === choice) ?? alerts[0];
  const anchor = alert?.ts ?? t?.started ?? 0;
  const from = t ? anchor - 120 : epoch(start);
  const to = t ? anchor + 120 : from + minutes * 60;
  useEffect(() => {
    play(false);
    show(undefined);
    fail(false);
    if (!Number.isFinite(from)) return;
    const controller = new AbortController();
    request("/api/timeline/" + v.id + "?from=" + from + "&to=" + to, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d: Timeline) => {
        if (!controller.signal.aborted) {
          show(d);
          seek(t ? anchor : Math.min(to, Math.max(from, d.asof)));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [from, to, v.id, refresh]);
  const end = Math.max(from, Math.min(to, data?.asof ?? to));
  useEffect(() => {
    if (!playing) return;
    const interval = setInterval(
      () =>
        seek((x) =>
          Math.min(end, x + (t ? 1 : Math.max(1, Math.floor(minutes / 3)))),
        ),
      125,
    );
    return () => clearInterval(interval);
  }, [playing, end, t, minutes]);
  useEffect(() => {
    if (cursor >= end) play(false);
  }, [cursor, end]);
  const { paths, stops } = useMemo(
    () => routeSegments(data?.samples ?? []),
    [data],
  );
  const fixes = paths.flat();
  const fix = fixes.findLast((f) => f.ts <= cursor) ?? data?.prior;
  const row = data?.samples.findLast((r) => r.ts <= cursor);
  const e = row && cursor - row.ts <= 4 ? row.engine : null;
  const gap = !fix || cursor - fix.ts > 4 || !row?.gps;
  const xs = fixes.map((f) => f.lng),
    ys = fixes.map((f) => f.lat);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const scale = Math.min(
    506 / Math.max(0.0001, x1 - x0),
    164 / Math.max(0.0001, y1 - y0),
  );
  const xy = (f: (typeof fixes)[number]) => [
    280 + scale * (f.lng - (x1 + x0) / 2),
    108 - scale * (f.lat - (y1 + y0) / 2),
  ];
  const related =
    data?.events.filter((ev) => !t || !ev.num || ev.num === t.num) ?? [];
  const past = related.filter((ev) => ev.ts <= cursor);
  const marker = t
    ? Math.max(0, Math.min(100, ((anchor - from) * 100) / (end - from || 1)))
    : 0;
  return (
    <>
      <div className="opsControls">
        {t ? (
          <>
            {alerts.length > 1 && (
              <label>
                Alert time · IST
                <select
                  value={alert.seq}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {alerts.map((ev) => (
                    <option key={ev.seq} value={ev.seq}>
                      {ist(ev.ts)} · {ev.action}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button onClick={() => workshopPDF(t, v, s, alert)}>
              <FileDown />
              Workshop PDF
            </button>
            {t.predecessor && (
              <button onClick={() => review(t.predecessor!)}>
                Prior incident #{t.predecessor}
              </button>
            )}
          </>
        ) : (
          <>
            <label>
              Start · IST
              <input
                type="datetime-local"
                value={start}
                onChange={(ev) => setStart(ev.target.value)}
              />
            </label>
            <label>
              Duration
              <select
                value={minutes}
                onChange={(ev) => setMinutes(+ev.target.value)}
              >
                {[15, 30, 60, 120, 360].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <button onClick={() => open(v.id)}>Inspect {v.id}</button>
        <button onClick={() => reload(refresh + 1)}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      {!Number.isFinite(from) ? (
        <p>Choose a start time.</p>
      ) : failed ? (
        <p role="status">History unavailable. Try Refresh.</p>
      ) : !data ? (
        <p>Loading history…</p>
      ) : (
        <>
          <div className="opsLead">
            <div>
              <small>
                {t
                  ? "INCIDENT #" + t.num + " / " + t.fault.toUpperCase()
                  : "TRIP HISTORY / " + v.route.toUpperCase()}
              </small>
              <h2>{ist(cursor)} IST</h2>
            </div>
            <span className={"badge tone" + (gap ? 3 : 0)}>
              {gap ? "GPS gap" : "Position available"}
            </span>
          </div>
          <div className="scrub">
            <button
              aria-label={playing ? "Pause replay" : "Play replay"}
              disabled={end <= from}
              onClick={() => {
                if (cursor >= end) seek(from);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <div>
              {t && <i style={{ left: marker + "%" }} />}
              <input
                type="range"
                aria-label="Replay time"
                min={from}
                max={end}
                value={cursor}
                onChange={(ev) => {
                  play(false);
                  seek(+ev.target.value);
                }}
              />
            </div>
          </div>
          <div className="rangeLabels">
            <span>{clock(from)}</span>
            <span>
              {t
                ? data.asof < to
                  ? "Recording · refresh for new samples"
                  : "±2 min around the alert"
                : "Simulated trail · IST"}
            </span>
            <span>{clock(end)}</span>
          </div>
          <div className="replayGrid">
            <section>
              <div className="trail">
                {fixes.length ? (
                  <svg
                    viewBox="0 0 560 216"
                    role="img"
                    aria-label="Projected GPS trail with breaks at missing positions"
                  >
                    {paths.map((path, i) => (
                      <g key={i}>
                        <polyline
                          fill="none"
                          stroke="#b8ced1"
                          strokeWidth="6"
                          points={path.map(xy).join(" ")}
                        />
                        <polyline
                          fill="none"
                          stroke="#00786e"
                          strokeWidth="5"
                          strokeLinecap="round"
                          points={path
                            .filter((f) => f.ts <= cursor)
                            .map(xy)
                            .join(" ")}
                        />
                        {path.length === 1 && (
                          <circle
                            cx={xy(path[0])[0]}
                            cy={xy(path[0])[1]}
                            r="4"
                            fill="#9ab5b8"
                          />
                        )}
                      </g>
                    ))}
                    {fix && fix.ts >= from && (
                      <g transform={"translate(" + xy(fix) + ")"}>
                        <circle r="19" fill="#1c6ee223" />
                        <circle
                          r="9"
                          stroke="white"
                          strokeWidth="3"
                          fill={gap ? "#a35c1b" : "#245bd3"}
                        />
                      </g>
                    )}
                  </svg>
                ) : (
                  <p>No valid positions in this interval.</p>
                )}
                <small>
                  {interview ? "Simulated GPS" : "Traccar"} · projected trail ·
                  north ↑
                </small>
              </div>
              <p>
                {fix
                  ? "Last fix " +
                    ist(fix.ts) +
                    " IST · " +
                    fix.lat.toFixed(5) +
                    "°, " +
                    fix.lng.toFixed(5) +
                    "°"
                  : "No earlier position"}
              </p>
              <div className="metrics">
                {[
                  ["Speed", gap ? "—" : fix!.speed.toFixed(1) + " km/h"],
                  ["Coolant", e ? e.coolant + " °C" : "—"],
                  ["Oil", e ? e.oil + " bar" : "—"],
                  ["Battery", e ? e.battery + " V" : "—"],
                  ["Fuel rate", e?.fuel != null ? e.fuel + " L/h" : "—"],
                  ["Engine", e ? e.rpm + " rpm" : "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    {label}
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>
            <section className="historyLog">
              <h3>Event timeline</h3>
              <p>
                {past.length} of {related.length} events reached
              </p>
              {related.map((ev) => (
                <button
                  key={ev.kind + ev.seq}
                  className={ev.ts > cursor ? "future" : ""}
                  onClick={() => {
                    play(false);
                    seek(ev.ts);
                  }}
                >
                  <time>{clock(ev.ts)}</time>
                  <span>
                    <b>
                      {ev.num ? "#" + ev.num + " · " : ""}
                      {ev.action}
                    </b>
                    <small>
                      {ev.actor} · {ev.note}
                    </small>
                  </span>
                </button>
              ))}
              {!related.length && <p>No recorded actions in this interval.</p>}
              <h3>Stops and signal gaps</h3>
              {stops
                .filter((x) => x.seconds)
                .map((x) => (
                  <button
                    key={x.ts}
                    onClick={() => {
                      play(false);
                      seek(x.ts);
                    }}
                  >
                    <time>{clock(x.ts)}</time>
                    <span>Stopped {x.seconds} s</span>
                  </button>
                ))}
              {paths.slice(1).map((path, i) => (
                <p key={i}>
                  {clock(paths[i].at(-1)!.ts)} – {clock(path[0].ts)} · GPS gap
                </p>
              ))}
              {(!fixes.length || end - fixes.at(-1)!.ts > 4) && (
                <p>GPS missing at the end of the interval</p>
              )}
              {fixes.length > 0 && fixes[0].ts - from > 4 && (
                <p>No GPS until {clock(fixes[0].ts)}</p>
              )}
              {!stops.length && paths.length === 1 && (
                <p>No stops or internal gaps</p>
              )}
            </section>
          </div>
          {t && (
            <details>
              <summary>Complete ticket history · #{t.num}</summary>
              {s.events
                .filter((a) => a.num === t.num)
                .reverse()
                .map((a) => (
                  <p key={a.seq}>
                    {ist(a.ts)} · {a.actor} · {a.action} · {a.note}
                  </p>
                ))}
            </details>
          )}
        </>
      )}
    </>
  );
}
