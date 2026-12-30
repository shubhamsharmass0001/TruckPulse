import { interview, request } from "./domain";
import type { Ticket, Vehicle, Fleet } from "./domain";
import { download, ist, nextAction, type Timeline } from "./operations";

// Build the document from an explicit ticket snapshot. No driver fields or
// notes from other incidents are included. The PDF stays on this device.
export async function workshopPDF(
  t: Ticket,
  v: Vehicle,
  s: Fleet,
  alert = s.events.find(
    (a) => a.num === t.num && a.actor === "Rules" && a.action !== "Recovered",
  ),
) {
  const anchor = alert?.ts ?? t.started;
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const result = await request(
    "/api/timeline/" +
      v.id +
      "?from=" +
      (anchor - 120) +
      "&to=" +
      (anchor + 120),
  );
  if (!result.ok) throw Error("Could not retrieve incident evidence");
  const data: Timeline = await result.json();
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.08, 0.15, 0.23),
    teal = rgb(0.01, 0.4, 0.39),
    muted = rgb(0.29, 0.38, 0.46),
    white = rgb(1, 1, 1);
  const label = (
    text: string,
    x: number,
    y: number,
    size = 11,
    font = regular,
    color = navy,
    maxWidth = 510,
  ) => {
    const clean = text
      .replace(/≥/g, ">=")
      .replace(/≤/g, "<=")
      .replace(/[^ -~°·]/g, "?");
    const width = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, {
      x,
      y,
      size: width > maxWidth ? (size * maxWidth) / width : size,
      font,
      color,
    });
  };
  page.drawRectangle({ x: 0, y: 707, width: 595, height: 135, color: navy });
  label("TRUCKPULSE    /    WORKSHOP HANDOVER", 38, 797, 11, bold, white);
  label(v.id + "    /    Incident #" + t.num, 38, 754, 26, bold, white);
  label(
    t.fault + "   ·   " + v.route + "   ·   Simulated fleet",
    38,
    726,
    13,
    regular,
    white,
  );
  const section = (text: string, y: number) => {
    label(text.toUpperCase(), 38, y, 10, bold, teal);
    page.drawLine({
      start: { x: 38, y: y - 10 },
      end: { x: 555, y: y - 10 },
      thickness: 1,
      color: rgb(0.81, 0.87, 0.9),
    });
  };
  const row = (name: string, value: string, y: number) => {
    label(name, 38, y, 11, regular, muted);
    label(value, 173, y, 11, bold, navy, 380);
  };
  section("Service record", 672);
  row("First evidence", ist(t.started) + " IST", 637);
  row("Technician", t.owner || "Unassigned", 614);
  row(
    "Workflow",
    t.status +
      "   /   " +
      (t.active ? "Sensor fault active" : "Sensor recovered"),
    591,
  );
  row("Open action", nextAction(t), 568);
  const visit = s.visits.filter((x) => x.tasks.includes(t.num)).at(-1);
  row(
    "Workshop visit",
    visit
      ? "Bay " + visit.bay + " · " + ist(visit.starts) + " IST"
      : "No visit booked",
    545,
  );
  section("Diagnostic evidence", 501);
  label(alert?.note ?? t.evidence, 38, 467, 13, bold);
  const bounds = Math.min(data.asof, anchor + 120);
  const rows = data.samples.filter((r) => r.ts <= bounds);
  const missing = (kind: "gps" | "engine") => {
    const stamps = rows.filter((r) => r[kind]).map((r) => r.ts);
    if (!stamps.length) return "No readings";
    return rows.some((r) => !r[kind]) ||
      [anchor - 120, ...stamps, bounds].some(
        (x, i) => i < stamps.length + 1 && (stamps[i] ?? bounds) - x > 4,
      )
      ? "Gaps detected"
      : "Available";
  };
  row("Capture (IST)", ist(anchor - 120) + " to " + ist(bounds), 436);
  row("GPS / engine", missing("gps") + " / " + missing("engine"), 412);
  row(
    "Fuel rate",
    rows.length && rows.every((r) => r.engine?.fuel != null)
      ? "Available"
      : "Incomplete or unavailable",
    388,
  );
  row(
    "Window status",
    bounds < anchor + 120 ? "Still recording" : "Capture interval ended",
    364,
  );
  row(
    "Current signals",
    [
      v.lost && "GPS missing",
      v.frozen ? "coolant frozen" : v.stale && "engine stale",
      v.engine?.fuel == null && "fuel unavailable",
    ]
      .filter(Boolean)
      .join(", ") || "Available",
    340,
  );
  section("Latest actions for this incident", 299);
  s.events
    .filter((a) => a.num === t.num)
    .slice(0, 5)
    .forEach((a, i) =>
      row(ist(a.ts), a.action + " · " + a.actor, 265 - i * 23),
    );
  label(
    "Generated " +
      ist(s.now) +
      (interview
        ? " IST   /   Browser simulation of engine and GPS"
        : " IST   /   Simulated engine and Traccar GPS"),
    38,
    103,
    10,
    bold,
    teal,
  );
  label(
    "Illustrative evidence for review. This document does not certify roadworthiness.",
    38,
    77,
    10,
    regular,
    muted,
  );
  label(
    "TruckPulse   /   Independent portfolio demonstration",
    38,
    42,
    10,
    regular,
    muted,
  );
  label("1 / 1", 528, 42, 10, bold, muted);
  download(
    new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
    v.id + "-incident-" + t.num + ".pdf",
  );
}
