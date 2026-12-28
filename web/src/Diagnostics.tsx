import { useState } from "react";
import { truckBrand, type Fleet, type Vehicle } from "./domain";
import { nextAction } from "./operations";
const systems = [
  {
    name: "Cooling",
    fault: "Overheating",
    key: "coolant",
    unit: "°C",
    rule: "≥105 °C · clear ≤98 °C",
    x: 48,
    y: 85,
  },
  {
    name: "Oil",
    fault: "Oil pressure",
    key: "oil",
    unit: "bar",
    rule: "≤1.5 bar · clear ≥2 bar",
    x: 124,
    y: 99,
  },
  {
    name: "Battery",
    fault: "Battery",
    key: "battery",
    unit: "V",
    rule: "≤23 V · clear ≥24 V",
    x: 222,
    y: 96,
  },
  {
    name: "GPS",
    fault: "GPS loss",
    key: null,
    unit: "s",
    rule: "No fix for 10 s · clear on new fix",
    x: 105,
    y: 22,
  },
] as const;
export function Diagnostics({
  v,
  now,
  events,
}: {
  v: Vehicle;
  now: number;
  events: Fleet["events"];
}) {
  const [key, pick] = useState("");
  const component =
    systems.find((x) => x.name === key) ??
    systems.find((x) => v.active.some((t) => t.fault === x.fault)) ??
    systems[0];
  const ticket = v.tickets.find((t) => t.fault === component.fault);
  const readings = component.key
    ? (v.history ?? []).map((r) => r[component.key!])
    : [];
  const min = Math.min(...readings),
    max = Math.max(...readings);
  const age = v.gps ? Math.max(0, now - v.gps.ts) : null;
  const val = component.key ? (v.stale ? null : readings.at(-1)) : age;
  return (
    <section className="componentView">
      <svg viewBox="0 0 390 141" aria-label="Truck component diagram">
        <rect x="7" y="126" width="373" height="5" rx="2" fill="#ccd8ed" />
        <path d="M23 102V68L42 34H119L133 65V102Z" fill="#3162df" />
        <path d="M34 67L48 42H83V67Z M92 42H114L124 67H92Z" fill="#192e50" />
        <rect x="142" y="18" width="222" height="73" rx="6" fill="#dce6f9" />
        <path d="M142 18H364M142 89H364" stroke="#4168bf" strokeWidth="4" />
        <rect x="69" y="72" width="34" height="21" rx="3" fill="#162e50" />
        <text
          x="86"
          y="88"
          textAnchor="middle"
          fontWeight="800"
          fontSize="15"
          fill="#fff"
        >
          {truckBrand.initials}
        </text>
        <text
          x="253"
          y="63"
          textAnchor="middle"
          fontWeight="800"
          fontSize="22"
          fill="#2952b3"
        >
          {truckBrand.name}
        </text>
        <rect x="19" y="97" width="349" height="13" rx="4" fill="#314561" />
        {[78, 272, 321].map((x) => (
          <g key={x}>
            <circle cx={x} cy="108" r="19" fill="#25324a" />
            <circle cx={x} cy="108" r="10" fill="#a8bcd9" />
          </g>
        ))}
        {systems.map((c, i) => (
          <g
            key={c.name}
            transform={"translate(" + c.x + "," + c.y + ")"}
            role="button"
            tabIndex={0}
            aria-label={"Inspect " + c.name}
            onClick={() => pick(c.name)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                pick(c.name);
              }
            }}
          >
            {c === component && (
              <circle r="18" stroke="#15998f" strokeWidth="3" fill="none" />
            )}
            <circle
              r="13"
              stroke="white"
              strokeWidth="2"
              fill={
                v.active.some((t) => t.fault === c.fault)
                  ? "#bd382d"
                  : "#132b47"
              }
            />
            <text textAnchor="middle" y="4" fill="white" fontWeight="bold">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <div className="componentTabs">
        {systems.map((c, i) => (
          <button
            key={c.name}
            aria-pressed={c === component}
            onClick={() => pick(c.name)}
          >
            {i + 1} {c.name}
            {v.active.some((t) => t.fault === c.fault) && " !"}
          </button>
        ))}
      </div>
      <div className="evidence">
        <strong>
          {component.name} ·{" "}
          {val == null ? "Unknown" : val + " " + component.unit}
          {!component.key && " since fix"}
        </strong>
        {readings.length > 1 && (
          <svg width="100" height="26" aria-label="Latest trend">
            <polyline
              fill="none"
              stroke="#127f79"
              strokeWidth="2"
              points={readings
                .map(
                  (y, i) =>
                    (i * 98) / (readings.length - 1) +
                    "," +
                    (23 - (19 * (y - min)) / (max - min || 1)),
                )
                .join(" ")}
            />
          </svg>
        )}
        <p>
          {component.rule}
          {component.key && " · 3 to trigger, 5 to clear"}
        </p>
        {ticket ? (
          <>
            <b>
              #{ticket.num} ·{" "}
              {ticket.active
                ? "Active for " +
                  Math.max(
                    0,
                    now -
                      (events.find(
                        (a) =>
                          a.num === ticket.num && a.action === "Recurrence",
                      )?.ts ?? ticket.started),
                  ) +
                  " s"
                : "Recovered"}{" "}
              · {ticket.status}
            </b>
            <p>
              {ticket.evidence} · {nextAction(ticket)}
            </p>
          </>
        ) : (
          <p>
            {val == null
              ? "Check input freshness"
              : "No recorded incident for this component"}
          </p>
        )}
      </div>
    </section>
  );
}
