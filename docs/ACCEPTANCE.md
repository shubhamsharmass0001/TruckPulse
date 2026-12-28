# Local release acceptance

These are the original baseline checks. See the [latest PDF audit](PDF_AUDIT.md) for the expanded test suite and current model results.

Tested on Apple Silicon macOS, 8 GB RAM, Java 21 (Corretto), Maven 3.9.9, PostgreSQL 16, Traccar 6.6 release server, Python 3.12, Node 26 and Playwright driving installed Brave. Browser commands used `export BROWSER="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"`. This is a local validation of the demo, without real vehicles.

**PASS on GitHub Actions.** The [hosted Docker run](https://github.com/shubhamsharmass0001/TruckPulse/actions/runs/52248819364) passed startup, smoke, browser verification and teardown on Ubuntu 24.04. The original macOS baseline below used native services because Docker was unavailable on that host. A native isolated copy uses new credentials, PostgreSQL and H2 directories, cached toolchains and a fresh npm ci. The original demo was shut down before using the same loopback ports.

| Check | Outcome | Evidence |
|---|---|---|
| 1. Fresh provisioning | PASS native · PASS hosted Compose | Two scripts/up native runs with 12 vehicles and 12 unique registered devices. Both smoke checks passed. Repeat trace TP-112/1798397210 passed with two frames. |
| 2. Tracking | PASS | scripts/integration trace TP-112/1798396425. POST with a bad token returned 401. 20 kn became 37.04 km/h. Captured subset in fixtures/position.json. Playwright verified the map drawer at 12.99123°, 77.67891°. Timestamp matched the PostgreSQL sample. Duplicate and earlier data left that sample current. |
| 3. Selection | PASS | WORKFLOW=1 npm test in web. Map → detail → selected table row, queue → detail, keyboard table entry, search including empty results, all sort controls, counters, retained filters, maintenance, mobile menu and full-width dialog. No document overflow at 1440×900, 1024×768 or 390×844. |
| 4. Diagnostics | PASS | python3 scripts/demo.py twice. Spike rejected, heat ticket 16 then 17 after closure. Both preserved owner and closed state after Spring restart, seven audit records checked for 16. An unresolved heat incident on another truck remained unique. scripts/concurrency.py with local env sent 24 parallel duplicate oil events and observed one ticket then recovery. Browser also completed an oil ticket. |
| 5. GPS | PASS | node web/outage.mjs stopped the tracker. Stale marker stayed at the same pixel transform through 10.5 s of observation. Motion resumed on startup. node web/reconnect.mjs checked exactly one surviving socket after restarting Spring. |
| 6. Provenance | PASS | node lab.mjs verified separately labelled fixture and historical modes. Real artifact, 15 class-stratified replays checked by FastAPI TestClient against offline predictions. Schema, signature, censoring and prefix checks in ml/test_*.py. See metrics.json for hashes, decoder choice and test matrices. |
| 7. Resilience | PASS for exercised cases | Browser tests intercepted unavailable tiles, HTTP 503 and recovery. Expected errors appeared during forced failures. No page exceptions. Generated secrets absent from web/dist and /api/state. Stopping the actual ML process left fleet navigation working. Reconnect restored model access. Keyboard focus, Enter and Escape exercised. No formal accessibility certification. |
| 8. Suites and reset | PASS native | Maven 2, frontend 3, simulator 2 and ML 7 tests passed. Ruff, TypeScript, Prettier and production build passed. scripts/reset-test retained an unseeded sentinel sample and cleared seeded tickets. |

## Repairs during acceptance

Replaced key-restricted map tiles, repaired the table width and tablet layout, gated seeded GPS interruption on a persisted fix, corrected numeric sorting, scoped a browser selector to the active dialog and quoted Compose volume strings after a YAML parse failure. The test runner must start after the Vite build finishes. Build output includes a non-fatal bundle-size warning.

## Repeatability

See the [README](../README.md) for run commands. Native-only outage helpers temporarily stop demo services and must be run from the project root against the matching running demo. For concurrency use `( . scripts/env && .local/venv/bin/python scripts/concurrency.py )` with TP-111 normal and no outstanding oil ticket. Run scripts/reset-test only on disposable demo history. Historical training was run once, with the official split and an explicit model family. No real CAN bus, OBD-II port or OEM system was accessed.

A post-exit check found that the original native launcher lost background jobs when the invoking shell ended. The revised launcher starts detached service sessions and checks for a recent paired sample. A separate command after launcher exit returned the TruckPulse HTML title.

## Revision 2 ML acceptance

All four upstream classifier families plus the reactive proxy completed. The signed random forest passed scripts/verify-model with 11 tests and 15 offline-to-API parity comparisons. The running /lab/metadata identified TP2 and 11 validation policies. Browser automation opened the comparison, checked family labels, selection, alarm and miss counts and executed historical inference. See [model review](MODEL_REVIEW.md) for the low recall limitation.
