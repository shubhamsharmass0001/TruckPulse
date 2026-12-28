# Interview walkthrough

## Dispatcher · 90 seconds

Start from a healthy TP-107 with no unresolved tickets. This is the seventh truck, called TP-07 in the brief.

- **0–20 s** — Choose Fleet overview, search for TP-107, open the map marker and inspect Cooling. Confirm speed, last paired timestamp and the simulated source.
- **20–45 s** — Choose Overheating. Three consecutive readings at or above 105 °C confirm the illustrative alert. Show the component, trend, duration and ticket number.
- **45–70 s** — Acknowledge, enter Asha Rao as assignee and assign. The rules track sensor state independently of the technician.
- **70–90 s** — Clear fault. Wait for five consecutive readings at or below 98 °C. Choose Replay on this ticket. Show the original rule event, assignment and recovery. The job stays assigned.

The [browser rehearsal](screenshots/rehearsal.png) completed in 80.3 seconds on an isolated fixture stack. After the timed demo, use Workshop PDF for a one-page handover or choose Plan visit from vehicle details. To finish the ticket, start work, resolve and close.

For the API rehearsal run `python3 scripts/demo.py` with TP-101 normal and no outstanding heat ticket. It records a closed ticket.

## Analyst · 30 seconds

In Prediction Lab read the source badge. In trained mode select a SCANIA record and run inference. Compare expected costs and the observed class. The proxy uses thresholds on anonymous readouts. Open Validation comparison. The 0.65 cutoff reduced false alarms from 4,579 to 61 on the test split but detected only 7 of 142 failures. Explain why the higher macro F1 alone cannot justify operational use. These historical results cannot diagnose TP-101. Fixture mode demonstrates navigation only.
