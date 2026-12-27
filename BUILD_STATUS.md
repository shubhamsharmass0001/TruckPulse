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
