# TruckPulse

**[Open the live interview demo](https://shubhamsharmass0001.github.io/TruckPulse/)** · No sign-in required.

An independent commercial fleet engineering portfolio for connected-vehicle monitoring, diagnostic validation and maintenance triage. No OEM affiliation or safety certification. The 12 Bengaluru vehicles and their signals are fictional. The full Docker stack uses a real Traccar server for GPS transport. Historical Scania analysis runs separately.

![TruckPulse 3D fleet depot](docs/screenshots/depot-1440.png)

## Try the public demo

1. Open **3D depot**, select **Fleet** and choose **DT-101**. Set **Simulate** to **Oil pressure**. Three consecutive low readings confirm a fault in about six seconds.
2. Choose **Inspect truck** to acknowledge the ticket and clear the fault. Five healthy readings confirm recovery. Use **Maintenance** to replay an incident or plan a workshop visit.
3. In **Prediction Lab**, switch between validation and test results. Replay **Case 13** for a correctly detected failure or **Case 01** for a false alarm.

GitHub Pages serves a browser-only edition. Each tab simulates engine and GPS samples every two seconds, starting with 18 minutes of generated history. Samples are kept for up to one hour. Reload to reset all changes. This edition uses no server database, live Traccar connection or private inference endpoint.

The Lab displays historical Scania results separately. The private TP3 export ran the trained service on 15 held-out examples and checked every decision against its offline prediction. Only the anonymized results and component scores are included here. The browser recomputes the weighted score and applies the validated 0.346 cutoff to the saved timing window. It checks the result against the original response. Aggregate metrics come from [the full evaluation](docs/metrics.json), not from the 15 examples. See [data attribution](THIRD_PARTY_NOTICES.md).

The [Pages workflow](.github/workflows/pages.yml) tests the production bundle under the repository subpath before publishing only `web/dist`. To preview from `web/`, run `npm ci`, `npm run build:interview`, then `npx vite preview --base=/TruckPulse/ --host 127.0.0.1`. Run `URL=http://127.0.0.1:4173/TruckPulse/ node interview.mjs` with Playwright Chromium installed. The default Docker and Codespaces builds continue to use the server APIs.

## Run in GitHub Codespaces

[Open in Codespaces](https://codespaces.new/shubhamsharmass0001/TruckPulse?ref=main) · [Cloud setup and backup recovery](docs/CODESPACES.md)

The trained demo requires read access to the private TP3 release. The dev container starts Compose and checks the historical predictions automatically. Open private port 5173 after startup. Public checkouts can run in fixture mode or train from the official data.

## Run locally

From the repository root run `scripts/up` and open [TruckPulse](http://127.0.0.1:5173). No API keys. The launcher creates local credentials in .env. Keep that file private and retain it with the databases.

- **Docker** requires Docker Compose v2, curl and OpenSSL. Only 127.0.0.1:5173 is published. For a fresh project use `COMPOSE_PROJECT_NAME=pulsecheck PORT=15173 scripts/up` in an isolated checkout. Use the same project name for shutdown.
- **Native Apple Silicon macOS** uses `scripts/up native` with Homebrew PostgreSQL 16 binaries on PATH, uv, Node 22.15+ with npm, curl, unzip and OpenSSL. The launcher downloads Corretto 21, Maven 3.9.9 and the Traccar 6.6 release into .local. The first build requires internet. Allow 8 GB RAM and roughly 6 GB free for native use including training, more for Docker images. Native loopback ports are 5173 web, 18081 Spring, 18082 tracker API, 15055 OsmAnd, 18083 ML and 55439 PostgreSQL. Compose uses 5432 internally.
- **Historical model** starts in labelled fixture mode on clean checkout. For real inference run `scripts/data`, then `scripts/train` and restart ML. See [ML setup](docs/ML.md) for Python dependencies, configurable paths and validation. The current local workspace has a trained artifact. Data and model binaries stay out of source control.
- **Shutdown** with `scripts/down` or `scripts/down native`. Restart after changing server code. `scripts/reset` erases seeded TruckPulse history and returns the demo to normal. After fresh positions arrive, `scripts/seed` reintroduces the three showcase scenarios.

## Try it

Start in **3D depot**. Select a truck in the **Fleet** list to follow its trip. Use **Bay camera** or the forklift icon to watch a pallet transfer. Each forklift unloads a pallet, exchanges it for another at the staging pads and loads the trailer. The truck then drives across the road and reverses back to its bay. Drag to pan, scroll to zoom and use the house icon to reset the view.

- **View entire depot** frames the three DT halls and 12 numbered loading bays. It clears the panels and keeps fault labels visible. **Reset camera** returns to the original framing. **Show warehouse interior** removes the roofs and exterior walls so the racks, forklifts and staging pads are visible. The bay camera opens this view automatically. Reduced-motion mode skips camera transitions.
- **Yard motion** pauses the illustrative animation and cycles between 1×, 2× and 0.5×. Sensor updates continue at their usual rate. Reduced-motion preferences start the scene paused.
- **Simulate** sets the selected truck’s scenario. Try **Brief spike** to see steam and a live temperature label. A threshold crossing appears as unconfirmed until the diagnostic service verifies it. Confirmed critical faults hold the affected lane until recovery. Choose **Normal readings** to clear a sustained scenario.
- **Fleet overview** opens the Traccar map. Yard routes and cargo transfers are illustrative. The GPS speed, health readings and tickets come from the simulator and its backend. Prediction Lab uses separate historical data.

[Watch the depot tour](docs/screenshots/depot-tour.mp4) · [Entire depot](docs/screenshots/depot-campus.png) · [Bay camera](docs/screenshots/depot-loading.png) · [Live spike](docs/screenshots/depot-heat.png) · [Mobile depot](docs/screenshots/depot-390.png) · [GPS view](docs/screenshots/fleet-1440.png)

The [Daimler Truck trailer lettering and DT cab badge](docs/screenshots/dt-101.png) appear in the depot and component diagram. The dashboard and dispatcher API use DT-101 through DT-112. Traccar and PostgreSQL retain the original TP-prefixed keys so GPS history, tickets and workshop visits stay linked.

Open DT-101, choose Overheating, wait about six seconds, acknowledge and assign the ticket. Start work, clear the fault, observe recovery, resolve and close. Prediction Lab has its own data source and step-based classes. [Timed interview script](docs/DEMO.md) · [Detail](docs/screenshots/detail.png) · [Tablet](docs/screenshots/fleet-1024.png) · [Mobile](docs/screenshots/fleet-390.png) · [Lab](docs/screenshots/lab.png)

## Operations

Open **Operations** and pick a vehicle under **Trips**. Scrub past stops and GPS gaps. **Incidents** aligns sensor readings, rule changes and ticket events around a selected alert. Use **Workshop PDF** to export one incident. Each export records its capture window and missing inputs.

- **Efficiency** starts with the last 15 minutes of the current IST day. Set a date, interval, truck or distance group, then export the filtered CSV. Older telemetry has no fuel readings. An incomplete interval or a trip under 1 km has no normalized fuel rate.
- **Data quality** shows missing, duplicate and late readings. Try **Freeze coolant** on a healthy vehicle and restore it after the status changes.
- **Workshop** combines open jobs for one vehicle and checks bay, vehicle and technician availability. **Shift handover** links unresolved work to incident history.
- **Prediction Lab** compares [TP3, TP2 and five upstream models](docs/MODEL_REVIEW.md) on validation and test data. TP3 reduced test false alarms from 61 to 45 and missed failures from 135 to 132. Recall remains 7.04%, so this historical comparison is for research only. The cost calculator uses fixed Scania validation results. These inputs have no effect on fleet health, model selection or test metrics.

[PDF audit and evidence](docs/PDF_AUDIT.md) · [Incident replay](docs/screenshots/replay-1440.png) · [Workshop planner](docs/screenshots/workshop-1440.png) · [Data quality](docs/screenshots/quality-1440.png)

```mermaid
flowchart LR
  Sim[Python simulator] -->|OsmAnd| Tracker[Traccar 6.6]
  Tracker -->|Authenticated JSON| API[Spring Boot 3]
  Sim -->|Engine samples| API
  API -->|Scenarios| Sim
  API <--> DB[(PostgreSQL 16 + Flyway)]
  Web[React + Leaflet + Recharts] <-->|REST and WebSocket| API
  Web -->|Historical replay only| ML[FastAPI]
  Data[Scania Component X v3] --> Pipeline[Mirzzo features and models]
  Pipeline -->|Signed local artifact| ML
```

The same-origin proxy serves the dashboard, /api, /stream and /lab. Secrets stay in the services. See [engineering details](docs/ENGINEERING.md), [source credits and licenses](THIRD_PARTY_NOTICES.md) and [test data provenance](docs/metrics.json).

## Checks and examples

```sh
scripts/smoke
curl -fsS http://127.0.0.1:5173/api/state
curl -fsS http://127.0.0.1:5173/lab/metadata
python3 scripts/demo.py
# Native test commands after setup
scripts/maven test
( . scripts/env && .local/venv/bin/python -m unittest discover -s ml )
.local/venv/bin/python -m unittest sim.test_sim
(cd web && npm run lint && npm run unit && npm run build)
# Use installed Chromium via BROWSER or install Playwright Chromium
(cd web && npx playwright install chromium)
(cd web && npm test && node depot.mjs && node motion.mjs && node lab.mjs)
scripts/integration
```

Run `(cd web && node operations.mjs && node accessibility.mjs)` against a seeded fleet with a saved, outstanding incident. The accessibility suite checks 13 views at three widths. Set `VERBOSE=1` for elements requiring visual review. For native verification, `scripts/check-operations` uses the built backend JAR, a temporary schema on the local PostgreSQL server and free port 18091. With the original dataset, signing key and fitted checkpoints, run `( . scripts/env && FIXTURE_ONLY=1 .local/venv/bin/python -m ml.verify_analysis )` to reproduce validation selection and test matrices without retraining.

Use `(cd web && DISPOSABLE=1 node acceptance.mjs)` and `(cd web && DISPOSABLE=1 node rehearse.mjs)` only on **separate, fresh fixture stacks**. Each creates persistent DT-107 work orders. Set `URL` for an alternate test server.

The full control walkthrough books a visit, creates tickets and **resets demo data**. GitHub Actions runs it last on a disposable Compose stack. To reproduce on a fresh isolated fixture stack, run `(cd web && DISPOSABLE=1 URL=http://127.0.0.1:15173 node controls.mjs)` using that stack's port. Keep your normal installation separate.

See [upstream reproduction](docs/ML.md#reproduce-the-upstream-cli-benchmark) for the full Scania CLI run and signed feature comparison. GitHub Actions uses labelled fixtures to keep the licensed inputs and trained artifacts local.

The motion check expects a running, healthy DT-101. It watches a full cycle and intercepts browser responses to test sustained fault displays without creating tickets. Run `(cd web && LIVE_SPIKE=1 node motion.mjs)` for an additional real simulator spike on a normal DT-101. It restores the normal scenario and checks that no ticket was created.

`WORKFLOW=1` adds a real oil ticket cycle to the browser test on a normal DT-101. Browser tests refresh screenshots. The native integration trace pauses DT-112 and injects a known coordinate. Only use the scripts on demo data. See [acceptance evidence](docs/ACCEPTANCE.md).

## Troubleshooting

Check `docker compose ps` and `docker compose logs --tail=50` or native .local/*.log. If telemetry is stale, resume the vehicle and check tracker and simulator logs. Registration retries during startup. Offline tiles switch to a schematic. If replay shows Fixture only, verify the signed artifact and matching .env, unset FIXTURE_ONLY and restart ML. If the build fails on occupied ports, stop the previous demo or choose another Compose PORT. Native runs use fixed ports. This trusted-local demo has no operator authentication and should stay on loopback.

## Resume highlights

- Integrated 12 simulated vehicles through Traccar, Spring WebSockets and PostgreSQL, verifying a known GPS fix and speed in the browser.
- Implemented persistent diagnostic rules and audited ticket transitions, testing 24 concurrent duplicate deliveries against a single incident.
- Compared four model families on 5,046 validation vehicles and quantified the tradeoff between false alarms and missed failures on 5,045 held-out Scania vehicles. [Model review](docs/MODEL_REVIEW.md)
