# TruckPulse build log

1. Empty workspace. Docker CLI absent. Checking native dependencies and upstream revisions.

1. Native Java 21 / Spring Boot package passed. PostgreSQL 16 Flyway V1 created 12 rows. Traccar 6.6 release server provisioned automatically. Received TP-101 UTC 1798396009 at 13.042692, 77.596521 and 44.0413 km/h via authenticated JSON. Sustained heat and battery created two tickets. Seed GPS loss started before first fix during slow server startup, so initial gap requires repair.

1. React/Vite TypeScript build passed after replacing an unavailable icon. Browser WebSocket frames observed. Initial Carto key error and Tailwind table width repaired. OpenStreetMap rendered with attribution on second inspection. Simulator and fixture tests 4 passed, trained parity skipped pending download. Native demo running at http://127.0.0.1:5173. Compose authored, Docker unavailable.

2. PASS scripts/integration, trace TP-112/1798396425. OsmAnd GET port 15055 UTC seconds and 20 kn. Sanitized captured forwarding JSON docs/fixtures/position.json. PostgreSQL and browser 12.99123°, 77.67891°, 37.04 km/h (37.0 in detail). Two WS frames. 401 with bad token, duplicate and older fix retained current state. web/outage.mjs stopped Traccar, observed stale frozen marker and fresh motion on restart. Spring package 2 JUnit tests passed. Simulator restart reprovisioned without duplicate IDs.

3. Audited Mirzzo CLI (both documented commands present), cutoff slicing, censoring, pipeline persistence and comparison code. Validation picks decoding by mean challenge cost for the upstream logistic classifier. Explicit comparison with upstream five-class ReactiveThresholdBaseline. Downloads in progress.

3. PASS official v3 downloads, upstream training, held-out scoring, authenticated artifact, fixture and real browser checks. 31,850 training rows. Validation expected-cost 9.374752 vs direct 12.839873. Test n=5,045, F1 0.029836 vs proxy 0.004701, costs 9.311992 vs 9.845590. High false alarm rate. Signed artifact verified against offline replay, FastAPI test suite passed before service restart. Hashes and matrices in docs/metrics.json.

4. PASS 2 simulator tests, 2 JUnit tests, 24 concurrent identical 1.5 bar messages created ticket 15 only. Two scripts/demo.py passes, distinct tickets 16/17 after closure. Active resolve rejected without override. API restarted during sustained TP-102 heat and one active heat incident remained. Recovered and closed 16/17 persisted with Asha Rao and seven audit events. scripts/reset-test preserved the unseeded sentinel and removed seeded tickets. GPS seed now waits for an actual stored fix and stays lost across restarts.

5. PASS Vite build, TypeScript/Prettier, three frontend unit checks and WORKFLOW=1 Playwright. Inspected desktop, tablet, mobile and drawer. Fixed tablet clipping, direction indicators and decimal sorting. Fixed test selector ambiguity and reran through oil-pressure ticket closure, missing tiles, unavailable ML, HTTP 503 and recovery. Expected network failures only during injected outages. Browser runner uses installed Brave via BROWSER because Playwright's optional bundled Chromium extraction stalled.

6. README, demo, engineering notes, license notices, CI workflow and resume bullets written. Native verification passed Ruff, 7 ML, 2 simulator, 2 JUnit, 3 frontend, lint, production build and live smoke. Vite reports a 728 kB minified bundle advisory. CI and containers not run.

7. Native acceptance PASS. Separate source copy, npm ci, fresh PostgreSQL and H2 storage and new development credentials. Two scripts/up native runs, two 12-vehicle fixture smoke passes, 12 distinct device IDs and a second verified TP-112/1798397210 trace. Secrets absent from browser bundle and API snapshot. Actual ML interruption left the fleet usable, Spring restart reconnected with one socket. Compose and GitHub workflow YAML parsed after quoting volumes. Isolated Compose run BLOCKED because docker is absent. See docs/ACCEPTANCE.md.

7. Post-launch repair. Native nohup jobs ended with the command session. Replaced them with detached Node child processes and strengthened startup to require a recent paired GPS + engine sample. Reran scripts/up native and confirmed HTTP from a separate shell after exit.

ML revision 2. Baseline 33beee0 retained at artifacts/previous.bin and docs/metrics-v1.json. Rebuilding signed feature cache. Choose highest validation macro F1 under 5% class-0 false-positive rate, then lower validation challenge cost. No test-based selection.

Revision 2 checkpoint. Re-run scripts/train to reuse signed caches under artifacts/checkpoints. Current run logs .local/{random_forest,logistic_regression,catboost_two_stage,upgrade}.log. Training orchestrator and UI compile. Ten ML tests passed and one waits for v2. After training, run ( . scripts/env && .local/venv/bin/python -m unittest discover -s ml ), restart ML, verify web/lab.mjs, update metrics and notes.

Revision 2 complete. All five fitted checkpoints persisted. Validation selected random forest at 0.65 with macro F1 0.211128 and 1.67% FPR. Held-out macro F1 0.199451, false alarms 61/4903, recall only 7/142, cost 10.828741. Original split had been evaluated in v1. Verified 11 ML tests, 15 replay parity checks, API, Vite build, lint, trained smoke and live browser comparison. No simulated signals enter the model. See docs/MODEL_REVIEW.md.

3D depot redesign. Studied WareTrack in a WebGL-enabled browser. Created original depot geometry, camera controls, ID picking and live telemetry panels with the same type families, blue palette and compact floating layout. GPS and history remain separate from the schematic. Verified TypeScript, Prettier, production build and 3 unit checks. Playwright exercised truck selection, camera and navigation in depot.mjs, GPS/table/filter and simulated outage tests in test.mjs, and trained inference in lab.mjs. Captured the depot at 1440×900, 1024×768 and 390×844 without WebGL.

Animated depot in progress. Retain the software renderer and GPS view. Add independent truck, lift and pallet motion, with effects driven by fresh simulator readings and active alerts. Verify timing, picking and responsive controls before release.

Depot integration checkpoint. Seven unit checks passed. Three warehouse wings now share animated truck and forklift geometry. Production build passes. The first Playwright pass displayed TP-106 battery and TP-109 GPS loss markers on the live local stack. Added a bay camera, motion controls, persistent lane time between tabs and a compact fault control. Checking camera framing and end-to-end simulation.

First navigation regression exposed a pending Leaflet fitBounds animation after unmount when returning immediately from GPS. Disabled the fit transition. Rerun passed camera reset, pan, rotate, vehicle picking, reduced motion, animation playback and GPS round trip at three viewport sizes.

Animated depot verification. Local checkpoint febd3b0. Follow-up labels distinguish unconfirmed threshold crossings from confirmed health. Production build, TypeScript, Prettier and 7 unit tests passed. The existing Vite bundle-size advisory remains. Playwright passed the full seven-state cycle, paused rendering, reduced motion, picking, follow and bay cameras, desktop/tablet/phone checks, GPS navigation and outage recovery. LIVE_SPIKE=1 triggered 110.2 °C on TP-101 through the running simulator, showed an unconfirmed heat marker while yard playback was paused, restored Normal and verified no new incident. Isolated browser responses exercised oil pressure, a confirmed critical stop, recovery, battery, GPS loss and sensor staleness. Live TP-106 battery and TP-109 GPS loss remained intact. Historical replay, validation table and 12-vehicle scripts/smoke checks passed. See README and docs/ENGINEERING.md for behavior and test commands.

Recorded the running depot, bay camera and follow mode in docs/screenshots/depot-tour.mp4. Verified the 1280×800 recording runs 34.24 seconds.

PDF audit in progress. Read all eight blueprint pages and the 30 unchecked fields. Preserve the existing animated depot, historical model selection and native databases. Gaps include five-sample recovery, late delivery isolation, fuel and quality, scenario replay, linked incidents, trip and incident review, report exports, workshop scheduling and PDF, shift and validation cost tools. Docker is absent. Verify the native path and record the evidence separately.

Phase 1 and 2 verified. Flyway V2 adds delivery counters, scenario seeds, incident links, bookings and task associations. Java 3/3 and Python simulator 3/3 passed. scripts/check-operations used a temporary PostgreSQL schema. First run found an RPM decimal cast bug. Switched to float8 and reran successfully, including 12 parallel duplicate deliveries per truck, conflicting visit proposals, timeline order, malformed input, recovery and predecessor checks.

Frontend checkpoint. The Operations workspace includes trip and incident replay, PDF and CSV export, fuel and efficiency, quality monitor, planner and shift summary. Added component evidence and validation cost estimates. Build, lint and 12 frontend tests passed. Starting clean native acceptance with a fresh database.

Native acceptance on a clean fe4fdbb copy with cached JVM/Traccar distribution and fresh databases. The cached distribution lacked logs and data directories. Updated scripts/service to create them. Two native starts and both fixture smoke checks passed with 12 devices. Known TP-112 fix 1798409974 matched at 37.04 km/h. Closed ticket #4, tested 24 concurrent oil deliveries and sensor recovery. TP-107 frozen coolant, GPS loss and recovery, two tickets in a single visit, shift history link and persistence after an actual Spring restart passed. Briefly stopped Traccar, verified pixel freeze and movement after restart. ML interruption preserved fleet access. Fixed a test race by waiting for the second ticket to reach the browser. All 11 ML tests and 15 historical replay decisions passed.

PDF acceptance checkpoint. Restored the original native databases and trained model. Re-scoring signed checkpoints matched nine data hashes, disjoint splits, 11 validation policies and both held-out matrices. Playwright verified IST range filtering, CSV, replay controls, export, responsive views, keyboard component controls and validation cost changes. The isolated TP-107 timed rehearsal confirmed heat at 25.9 seconds, assignment at 45.8 seconds and recovery with audit at 80.3 seconds. Stopped the additional test stack. The verified checklist copy now has 27 checks. Docker, the literal upstream training CLI sequence and exhaustive control/contrast inspection remain open.

PDF review delivery. docs/PDF_AUDIT.md records all 30 fields with evidence and remaining limits. The checked copy preserves the eight source pages and 30 interactive fields. Verified workshop export TP-102 incident 51 visually and against the incident. Final run passed native smoke (12 vehicles, Historical · trained), scripts/check-operations, 3 JUnit, 3 simulator, 11 ML and 12 frontend tests, 15 replay checks, Ruff, TypeScript, Prettier and production build. Vite still reports the large dashboard chunk advisory. The native stack remains available at http://127.0.0.1:5173/.

GitHub Actions repair for run 52248316640. Java, Python and the frontend build passed. Playwright 1.51.1 rejected the Ubuntu 26.04 runner. Compose teardown then failed before scripts/up had generated .env. Pinned Ubuntu 24.04, updated the setup actions, separated browser installation from compilation and guarded diagnostics and teardown. Local YAML and shell validation, the missing-environment path, the Ubuntu 24.04 Chromium dry run and 12 frontend tests passed. The full Compose and Chromium checks run on GitHub.

Final checklist review started. GitHub Actions run 52248819364 started all Compose services and passed fixture smoke and browser checks. Running both pinned upstream CLI commands against the original Scania inputs under .local/cli-audit. All three feature tables were rebuilt. The initial Chromium contrast audit found pale active navigation on hover and marginal context labels. Adjusting the colors, focus rings and control coverage before marking the checklist.

P7_03 local checks passed. After the CSS fixes, axe-core reported zero violations of the selected rules across 13 screens at three widths in the trained stack. The separate controls test passed with an isolated PostgreSQL schema and fixture service. It checked all 12 vehicle selections, drawer actions, assignment and closure, replay, workshop bookings, mobile navigation, reset cancellation and confirmation. Production build, TypeScript, Prettier and 12 frontend unit tests passed. Added both browser suites to CI.

The hosted Ubuntu 24.04 run 52250587234 succeeded on f1ea62e. All six Compose services, the fixture smoke test, 39 browser screen-size checks, dispatcher controls and cleanup passed. Independently verified exact CSV parity with the signed feature cache for 31,850 training, 5,046 validation and 5,045 test rows. The official CLI reused these tables. Prediction Lab continues serving the validation-selected model.

30/30 checklist items verified on 28 December 2026. Upstream prepare-features and run --reuse-features completed outside the deployment path. The nine input hashes, disjoint vehicle splits, three signed feature exports, five fitted files and ten validation/test prediction sets, metric reports and confusion matrices passed verification. The signed production artifact passed 11 ML tests and 15 offline replay comparisons. Reopened and rendered the updated eight-page form. All 30 fields have matching checked values and appearances. Original source remained blank. See docs/PDF_AUDIT.md and docs/ML.md for scope and evidence.

Prediction Lab revision 3. Comparing the five pinned upstream exports with TP2 and ID-free challengers. The validation objective is fewer missed failures and false alarms than TP2, at most 1% false positives on class 0 and no five-class macro F1 regression. Rank qualifying detectors by misses, then macro F1 and mean cost. Freeze before test scoring. Retain the existing artifact unless both error counts also improve in the retrospective test comparison.

TP3 candidate checkpoint. The first share-only challenger reduced false alarms to 39 but increased misses to 136. It was rejected. Added per-vehicle prefix counter rates and one- and four-readout changes, screening with validation only. The trend blend locked at 0.346 and improved validation errors from 82/128 to 49/122. Retrospective test errors moved from 61/135 to 45/132. This test set is already known. No deployment claim of independent generalization.

TP3 deployed for local historical replay. Verified all 10 prediction exports from the five upstream models and reproduced 16 validation policies, the TP2, TP3 and proxy test matrices, and all nine input hashes. The 0.346 trend ensemble scored 0.214440 test macro F1 and 10.481467 mean challenge cost. It detected 10 of 142 failures and correctly timed five. Recall remains too low for operational use.

Local release checks passed on 28 December 2026. Ruff, 17 ML tests with the signed model, all 15 API replays with TP2 comparisons and detector scores, smoke with 12 simulated vehicles, TypeScript, Prettier, 12 frontend tests, production build and 39 accessibility and layout checks passed. Chromium verified seven rows against the API on both splits and ran trained inference. Fixture-only ML tests also passed with two signed-artifact tests skipped. GitHub Actions runs the fixture stack and checks the published aggregate matrices without sensitive inputs or binaries.

Vehicle artwork update. The 3D trailers and component diagram now show Daimler Truck with DT cab-door badges. TruckPulse navigation and fleet identifiers are unchanged. TypeScript, formatting, all 12 frontend tests and the production build passed. Verified the truck lettering and diagnostics in Chromium.

Updated dispatcher fleet numbers to DT-101 through DT-112. Original Traccar and database keys remain stable. All 16 pre-existing ticket links survived the API restart. Three backend tests, twelve frontend tests, isolated operations checks and smoke passed. Chromium confirmed 12 DT depot tags, 12 DT GPS pins, truck artwork, diagnostics and search.

Daimler Truck and DT release verification. Chromium checked all 12 DT fleet numbers, both markings in the component diagram, camera controls, GPS navigation and three viewport sizes. Updated the depot screenshots. Local Maven, Ruff, simulator, signed model and replay verification, frontend checks, production build, fleet smoke and isolated operations tests passed.

GitHub Actions run 52310459931 exposed a replay issue when a recorded stop appeared alongside incident events. Stop buttons now mark their timestamps with the same time element as event buttons. Local Chromium verified seeking to three actual DT-102 stops and two incident events. Lint, all 12 frontend tests and production build passed. The dispatcher checks remain unchanged.

Industrial depot update started. Using the supplied reference for warehouse proportions, detailed loading bays and camera movement. Retaining the DT fleet, simulated fault signals and the existing historical ML separation.

Industrial depot complete. Three DT halls and 12 signed bays use removable exterior shells, detailed trucks, carton pallets, forklifts and a landscaped staging area. Added whole-site framing, interior view, automatic bay cutaway, animated camera changes and reduced-motion behavior. The historical prediction path is unchanged.

Passed TypeScript, Prettier, production build, 12 unit tests, desktop/tablet/mobile Chromium depot controls, all seven motion phases, browser-isolated fault and recovery checks and 39 responsive/accessibility checks. Recorded the local demo at 1280 × 720 and 25 fps, verified the full video decode and refreshed the depot screenshots. The video shows illustrative yard movement with simulated telemetry.

## Codespaces and local history recovery

- Added a Docker-in-Docker dev container with a single forwarded gateway, a read-only private model dependency, digest verification and workspace-specific signing. The launcher checks fleet readiness and all historical predictions. It rejects fixture fallback in trained mode.
- Added authenticated, ordered backup recovery to a new directory. Private data and keys stay outside source control. Documented the fresh simulated fleet and separate database restoration path.
- Local checks passed for the new installer and recovery tests (5), Python lint, shell syntax and dev container JSON. Hosted startup requires the account's Codespaces authorization.
- Downloaded the private release into an isolated temporary directory. SHA-256, fresh-key installation, cache verification and all 15 historical replay calls passed through the FastAPI test client.

## Public interview edition

- Added a separate GitHub Pages build using the existing React dashboard, a per-tab fleet simulator, and a historical TP3 replay. Docker and Codespaces keep the original service transport.
- Verified 15 historical responses against the trained model's stored predictions before exporting anonymized results. Model files, credentials and feature rows stay private.
- Local checks passed for both Vite builds, TypeScript, formatting, 12 unit tests and the interview browser suite. The suite exercises a depot fault through ticket closure, incident replay, PDF, reporting, workshop booking, all 15 TP3 cases, reset and mobile layout.
- [Publication and verification history](https://github.com/shubhamsharmass0001/TruckPulse/actions/workflows/pages.yml) records each deployment.

## Dedicated server deployment

- Added an isolated Compose project for a Linux VM with HTTPS, reviewer access, a dedicated Traccar PostgreSQL database and automatic telemetry retention. The GitHub Pages edition remains separate.
- The public ARM workflow exercises the HTTPS path using a disposable fixture. A real deployment requires the signed TP3 artifact and verifies inference before enabling the gateway. Hosting still requires a reachable server and DNS.
