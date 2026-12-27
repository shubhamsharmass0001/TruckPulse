# Interview walkthrough

## Dispatcher · 90 seconds

- **0–15 s** — Choose TP-101 near Hebbal on Fleet overview. Confirm speed, location, latest paired timestamp and the simulated source. Return to the table with Escape and verify the selected row.
- **15–30 s** — Reopen the drawer and choose Overheating. Watch the coolant trend cross 105 °C. Three sustained readings over at least four seconds trigger the rule. Note the evidence, score deduction and ticket number.
- **30–55 s** — Acknowledge. Enter Asha Rao as assignee, assign and start work. Explain why a repeated high reading updates the same incident.
- **55–75 s** — Clear fault. Observe the recovery below 98 °C. Recovery leaves the maintenance record open until the dispatcher resolves and closes it.
- **75–90 s** — Open Maintenance, select Closed, reopen TP-101 and inspect the event trail. A GPS gap has a separate timer and no mechanical penalty.

For the API rehearsal run `python3 scripts/demo.py` with TP-101 normal and no outstanding heat ticket. It records a closed ticket.

## Analyst · 30 seconds

In Prediction Lab read the source badge. In trained mode select a SCANIA record and run inference. Compare expected costs and the observed class. The proxy uses thresholds on anonymous readouts. Point to the large number of class 0 vehicles classified as class 4. A small cost improvement coexists with many false alarms. These historical results cannot diagnose TP-101. Fixture mode demonstrates navigation only.
