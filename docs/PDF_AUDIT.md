# TruckPulse blueprint verification

**30 of 30 checks passed.** Verified on Apple Silicon macOS and GitHub Actions (Ubuntu 24.04) on 28 December 2026. The [checked copy](../output/pdf/TruckPulse-verified.pdf) preserves all eight pages and 30 interactive fields. The supplied PDF remains unchanged.

Pages 1 and 2 frame an independent portfolio demonstration. Fleet overview synchronizes map and list. Trips reviews positions and stops. Vehicle details connect component evidence to action. Workshop groups repairs. Efficiency compares similar distances and exports a filtered CSV. Incidents exports a one-page handover. The animated yard is illustrative. The fleet uses simulated telemetry through a real Traccar service. Prediction Lab uses separate, historical Scania data. Page 8 lists references. No private OEM account or service is connected.

The seventh vehicle is TP-107 in this fleet. Evidence below combines clean fixture runs, isolated PostgreSQL tests and the working trained installation. Ticket IDs are local to each database. See [setup and commands](../README.md), [engineering assumptions](ENGINEERING.md) and [demo script](DEMO.md).

## Page 3 · Connect the fleet

| Field | Result | Evidence |
|---|---|---|
| P3_01 Local stack | Pass | [Hosted verification](https://github.com/shubhamsharmass0001/TruckPulse/actions/runs/52248819364) started the [six Compose services](../compose.yaml) on Ubuntu 24.04 from a clean checkout. Flyway, seeded vehicle registration, paired GPS and engine data, 12 unique trucks, fixture smoke, browser tests and teardown passed. Local macOS used native services. |
| P3_02 GPS through Traccar | Pass | [Integration trace](../scripts/integration) delivered TP-112 at UTC second 1798409974, 12.99123°, 77.67891°. Traccar forwarded 20 knots. Spring, PostgreSQL and browser agreed on 37.04 km/h. |
| P3_03 Sensor join | Pass | [Simulator](../sim/run.py) emits engine signals including L/h. Pairing uses vehicle ID and UTC second. UI and CSV use IST. Legacy fuel remains missing. |
| P3_04 Current state | Pass | [Isolated tests](../scripts/check_operations.py) cover duplicate and late messages, invalid payloads and credentials. Earlier packets cannot overwrite current state. |
| P3_05 Synchronization | Pass | [Reconnect](../web/reconnect.mjs) checked a fresh snapshot and one socket after Spring restarted. [Outage](../web/outage.mjs) confirmed a frozen marker then resumed motion. |
| P3_06 Map and list | Pass | [Browser test](../web/test.mjs) checked selection, keyboard access, sorting, filters, empty results and offline tiles. [TP-107](../web/acceptance.mjs) lost GPS while engine time advanced and recovered as one vehicle. |

## Page 4 · From sensor to service ticket

| Field | Result | Evidence |
|---|---|---|
| P4_01 Repeatable scenarios | Pass | Controls retain seed, event time and replay choice. [Simulator tests](../sim/test_sim.py) exercise generated signals. Pause, clear, frozen coolant and GPS loss exercised in the browser. |
| P4_02 Persistence and recovery | Pass | [Rule](../backend/src/main/java/pulse/Rule.java) requires three triggering samples and five clearing samples. A gap over four seconds resets the sequence. JUnit checked boundaries. [Demo](../scripts/demo.py) suppressed the spike and completed a heat ticket. |
| P4_03 Evidence | Pass | [Component diagram](screenshots/component.png) shows value, unit, rule, trend, duration and next action. Tested battery by mouse, oil by keyboard and cooling in the timed rehearsal. |
| P4_04 Unique repairs | Pass | [Concurrent delivery test](../scripts/concurrency.py) sent 24 parallel oil deliveries and found one ticket. The database also enforces uniqueness for open work. |
| P4_05 Ownership | Pass | Acknowledge through closure tested. Operator, owner and reason are retained. An active fault requires an override to resolve and blocks closure. Sensor recovery leaves assigned work open. |
| P4_06 History | Pass | Isolated integration covered closure and a linked successor. The disposable stack retained owner and history after restart. Replay links to earlier incidents. |

## Page 5 · Test failure predictions

| Field | Result | Evidence |
|---|---|---|
| P5_01 Inputs | Pass | Scania Component X v3, upstream revision bef9202. [Independent re-score](../ml/verify_analysis.py) verified nine input hashes and disjoint vehicle splits. Raw inputs, fitted checkpoints and secrets stay local. |
| P5_02 Upstream commands | Pass | Ran the pinned CLI with `prepare-features` and `run --reuse-features` on the complete v3 dataset. All three feature files matched signed checkpoints byte for byte. [Verification](../ml/verify_upstream.py) reproduced metrics and confusion matrices for all five models on both splits. See [commands and results](ML.md#reproduce-the-upstream-cli-benchmark). |
| P5_03 Selection | Pass | At the time of the PDF audit, eleven policies on 5,046 validation vehicles compared logistic regression, random forest, CatBoost and two-stage CatBoost. Random forest at 0.65 had macro F1 0.211128 and 1.67% class-0 false positives. The comparison receives the locked model explicitly. |
| P5_04 Horizon | Pass | [Lab](screenshots/lab.png) reports five classes in dataset steps. Boundaries are >48, (24,48], (12,24], (6,12] and [0,6]. |
| P5_05 Serving | Pass | [Signed model check](../scripts/verify-model) verified 15 FastAPI decisions against offline outputs. ML tests cover schema, ordering and signatures. The fresh fixture hid measured results and trained inference. |
| P5_06 Trade-offs | Pass | Recomputed both five-class test matrices and costs on 5,045 vehicles. Macro F1 0.199451, 61 false alarms among 4,903 class-0 vehicles, 135 missed failures among 142. The earlier model release had already seen this split. See [model review](MODEL_REVIEW.md) and [TP2 metrics](metrics-v2.json). |

**After the audit** the [TP3 review](MODEL_REVIEW.md) added five detection policies and verified both errors decreased. The original PDF evidence above describes TP2.

## Page 6 · Extensions

| Field | Result | Evidence |
|---|---|---|
| P6_01 Incident replay | Pass | [Replay](screenshots/replay-1440.png) aligns GPS, engine readings and actions ±120 seconds around the selected alert. Repeat queries returned identical event order. A live window can be refreshed while recording. |
| P6_02 Workshop PDF | Pass | [Example](../output/pdf/TP-102-incident-51.pdf) is a single rendered page for TP-102 incident 51. Checked evidence, missing inputs, unassigned owner, recovered signal and pending acknowledgement against the saved incident. No driver information. |
| P6_03 Data quality | Pass | [Quality](screenshots/quality-1440.png) separates estimated missing readings over 60 seconds from cumulative duplicates and late arrivals since migration. Freezing TP-107 coolant flagged unreliable health. Restoring input cleared the warning. |
| P6_04 Capacity | Pass | [Workshop](screenshots/workshop-1440.png) grouped two TP-107 jobs with one technician. Competing proposals returned one success and one HTTP 409. Bay, vehicle and technician conflicts are checked in a transaction. |
| P6_05 Cost comparison | Pass | [Validation estimates](screenshots/validation-costs.png) use the same INR assumptions for two fixed policies. Changing missed-failure cost changed the estimates without changing held-out results. Fixture mode hides estimates. |
| P6_06 Shift handover | Pass | [Handover](screenshots/shift-1440.png) links unresolved, unassigned and overdue work to history. A unit test covers midnight deduplication. Browser verified the link to the assigned incident. |

[Efficiency report](screenshots/efficiency-1440.png) · A filtered export for TP-102 from 12:49 to 12:52 IST showed 1.50 km, 24 seconds idle, 0.48 L and 32.34 L/100 km using unrounded inputs. TP-109 with interrupted GPS showed missing inputs. Values change with the observation window.

## Page 7 · Verification

| Field | Result | Evidence |
|---|---|---|
| P7_01 Startup | Pass native | Two starts in an isolated checkout with fresh PostgreSQL and Traccar storage, cached tools and a clean npm install. Both returned 12 unique vehicles. No generated credentials in the built dashboard or state payload. |
| P7_02 End to end | Pass | The known fix reached the browser and database. 29 tests passed across JUnit (3), simulator (3), ML (11) and frontend (12). Additional integration and Playwright checks are listed above. |
| P7_03 Inspection | Pass | [39 screen and viewport combinations](../web/accessibility.mjs), [control walkthrough](../web/controls.mjs), [focus screenshot](screenshots/keyboard-focus.png) and [Operations checks](../web/operations.mjs). Fixed the active navigation hover contrast and secondary labels. See the inspection scope below. |
| P7_04 Degraded operation | Pass | Stopped ML, Traccar and Spring separately on the disposable stack. Verified unaffected fleet access during ML outage, GPS freeze, reconnect and persistence. Browser also exercised missing tiles and HTTP 503 recovery. |
| P7_05 Evidence | Pass | [README](../README.md), [credits](../THIRD_PARTY_NOTICES.md), [fixture CI](../.github/workflows/verify.yml), screenshots and evaluation included. [Expanded CI](https://github.com/shubhamsharmass0001/TruckPulse/actions/runs/52250587234) passed on Ubuntu 24.04 with both new browser suites. |
| P7_06 Rehearsal | Pass | [Timed browser run](../web/rehearse.mjs) selected TP-107 at 0.3 s, confirmed heat at 25.9 s, assigned at 45.8 s, cleared at 70 s and verified [recovery and audit](screenshots/rehearsal.png) at 80.3 s. |

The controls demonstrate software behavior. They cannot assess roadworthiness. The historical classifier missed most failures and is unsuitable for dispatch decisions.

## Dashboard inspection scope

- At [1440 × 900](screenshots/replay-1440.png), [1024 × 768](screenshots/replay-1024.png) and [390 × 844](screenshots/replay-390.png), checked the depot, fleet, empty search, maintenance, vehicle diagnostics, six Operations tools, simulator and Prediction Lab. Checked document overflow and five axe-core rules covering contrast, button and command names, form labels and select names. No violations remained in the tested views. Visually reviewed the translucent depot panels, map overlay, timeline grid, active hover and keyboard focus where automated color checks have limitations.
- [Fleet](../web/test.mjs) and [depot](../web/depot.mjs) cover sorting, filter and menu states, camera tools, motion, list views and error recovery. The additional walkthrough covers vehicle selection from all 12 map markers, table rows and depot entries, component controls, drawer shortcuts, report and quality rows, booking and history links, all ticket transitions, replay, previous incidents and both reset choices. Destructive actions used only a disposable fixture stack.
- Checked trip stop links and historical inference on the trained installation. [Prediction Lab](../web/lab.mjs) and [Operations](../web/operations.mjs) cover model and fixture states, validation details, costs, CSV and PDF downloads, long names and mobile keyboard interaction. Button coverage is by distinct action across these workflows. This is a portfolio inspection without formal accessibility certification.
