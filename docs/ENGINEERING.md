# Engineering notes

**Telemetry.** Each simulated device interpolates along a short Bengaluru corridor on a repeating 480-second cycle, with a two-second target cadence. These are schematic line segments, without road matching. Speed is segment distance over travel time. Spring checks finite ranges for decimal degrees, knots, coolant °C, pressure bar, voltage V and engine rpm. The simulator sends UTC epoch seconds to OsmAnd on 15055 and converts km/h to knots. Authenticated Traccar JSON includes device.uniqueId, position.fixTime with UTC offset and speed in knots. Spring converts back with 1.852. The browser shows Asia/Kolkata. See [captured subset](fixtures/position.json).

**Identity and ordering.** Flyway provisions the fictional fleet once. The simulator creates a first local Traccar user and registers missing unique IDs. PostgreSQL keys samples by vehicle, channel and UTC second. Row locks serialize per-vehicle decisions. Exact event-time matches produce the paired timestamp within a 30-second window. Latest readings per channel stay independently visible. Late history does not replace newer fixes, duplicate timestamps retain the first payload. WebSockets signal snapshot reload and reconnect after 2 s. A 4 s poll covers dropped notifications. The map never extrapolates motion. Missing tiles switch to a labelled radial schematic.

**Illustrative rules.** Mechanical decisions require three or more observations spanning ≥4 s with no gap above 4 s. Trigger and recovery boundaries are inclusive.

| Sensor | Trigger | Clear | Health deduction |
|---|---:|---:|---:|
| Coolant | ≥105 °C | ≤98 °C | 40 |
| Oil | ≤1.5 bar | ≥2 bar | 40 |
| Battery | ≤23 V | ≥24 V | 20 |
| GPS | 10 s since last fix while engine reports | New fix | 0 |

Health starts at 100, floors at zero and becomes unknown after 10 s without engine data. A paused device cannot establish recovery. GPS has independent freshness. Missing first GPS is unknown. An incident and its ticket share one primary key. A partial unique index allows one non-closed record per device and fault. Rules record activation and recovery. Separate row-locked operator transitions log actor, time and notes. Resolution during a fault needs an override note. Closure requires recovery. A pre-closure recurrence reopens resolved work, a later occurrence starts a new record.

**Scope.** Local, trusted single-dispatcher prototype. Actor fields are self-reported. There is no production authentication, retention job or safety validation. Samples and Traccar history grow while running. Reset removes seeded samples and tickets in the app only, leaving Traccar history, users, registration and ML intact. A new sample may arrive immediately. Use shutdown when finished. No roadworthiness guidance.

**Historical analysis.** See [ML protocol](ML.md) for cutoff, split and scoring details. Scania's anonymized counters, histograms and vehicle specifications lack a supported mapping from GPS, RPM or simulated temperature. There is no live ML path. On the held-out split the validation-selected random forest flagged 61 of 4,903 class 0 vehicles and detected only 7 of 142 within 48 steps of failure. See the [model review](MODEL_REVIEW.md). The proxy predicted class 4 for every vehicle. Neither is suitable for dispatch decisions.

## 3D depot

The depot is an interactive spatial index for the 12 simulated vehicles. Each truck has a stable bay. Cab colors reflect health and GPS freshness. Position in the yard conveys no geolocation or docking assertion. Select Fleet overview to use the actual Traccar coordinates. Three.js geometry and transforms feed an orthographic software renderer with a depth buffer and per-pixel truck IDs. It redraws on status changes, camera changes and resize. This keeps the model available on browsers without WebGL. Camera controls include zoom, rotation, reset and panel visibility. The vehicle list provides a keyboard alternative to picking a truck.
