import metrics from "./metrics.json";
import saved from "./tp3-replay.json";

// Each row is a held-out /predict response. The private model supplies the
// timing window and three detector outputs, never the visitor's fleet.
const replay = saved.cases.map(({ step }, i) => ({
  id: "Case " + String(i + 1).padStart(2, "0"),
  step,
}));
export function historical(path: string, body?: string) {
  if (metrics.model !== saved.model || metrics.selection.name !== "trend_blend")
    throw Error("Incompatible scores");
  if (path === "/lab/metadata")
    return Response.json({
      ...metrics,
      mode: "Historical · TP3 replay",
      replay,
    });
  const index = replay.findIndex((r) => r.id === JSON.parse(body ?? "{}").id);
  if (index < 0 || path !== "/lab/predict")
    return new Response(null, { status: 404 });
  const row = saved.cases[index];
  const { share_forest, share_extra, rate_boost } = row.detector_scores;
  const fault_score = (rate_boost + (share_forest + share_extra) / 2) / 2;
  const prediction =
    fault_score >= metrics.selection.threshold ? row.timing_class : 0;
  if (
    prediction !== row.prediction ||
    Math.abs(fault_score - row.fault_score) > 1e-6
  )
    throw Error("Replay differs from TP3");
  return Response.json({ ...row, fault_score, prediction });
}
