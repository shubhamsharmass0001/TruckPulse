import { interview, request } from "./domain";
import { useState, useEffect } from "react";
import { Database } from "lucide-react";
import { cost } from "./operations";

type Metrics = {
  macro_f1: number;
  challenge_cost_mean: number;
  matrix: number[][];
};
type Candidate = Metrics & {
  name: string;
  decode: string;
  threshold?: number;
  fpr: number;
  recall: number;
};
function title(key: string) {
  return (
    (
      {
        logistic_regression: "Logistic regression",
        random_forest: "Random forest",
        catboost: "CatBoost",
        catboost_two_stage: "Two-stage CatBoost",
        share_forest: "Histogram forest",
        share_extra: "Histogram extra trees",
        share_blend: "Histogram ensemble",
        rate_boost: "Rate CatBoost",
        trend_blend: "Trend ensemble",
        reactive_baseline: "Reactive proxy",
        estimator_predict: "Native decision",
        expected_cost_minimization: "Minimum cost",
        validation_gate: "Score cutoff",
      } as Record<string, string>
    )[key] ?? key
  );
}
const pct = (value: number) => (100 * value).toFixed(2) + "%";
function summary(m: Metrics) {
  const normal = m.matrix[0].reduce((a, b) => a + b, 0);
  const fault = m.matrix
    .slice(1)
    .flat()
    .reduce((a, b) => a + b, 0);
  const missed = m.matrix.slice(1).reduce((a, row) => a + row[0], 0);
  return { alarms: normal - m.matrix[0][0], normal, missed, fault };
}
function Estimate({ model, proxy }: { model: Candidate; proxy: Candidate }) {
  const [inspection, edit] = useState(1500),
    [miss, setMiss] = useState(60000);
  return (
    <article className="estimates">
      <h3>Validation cost comparison</h3>
      <p>
        Illustrative INR estimates. Each alert leads to one inspection. A missed
        failure is an actual class 1–4 vehicle assigned class 0. These
        assumptions leave validation predictions and held-out results unchanged.
      </p>
      <div className="opsControls">
        <label>
          Inspection cost (₹)
          <input
            type="number"
            min={0}
            value={inspection}
            onChange={(e) => edit(Math.max(0, +e.target.value))}
          />
        </label>
        <label>
          Missed failure cost (₹)
          <input
            type="number"
            min={0}
            value={miss}
            onChange={(e) => setMiss(Math.max(0, +e.target.value))}
          />
        </label>
      </div>
      <div className="metrics">
        {[model, proxy].map((m) => {
          const result = cost(m.matrix, inspection, miss);
          return (
            <div key={m.name}>
              {title(m.name)}
              <strong>₹{result.total.toLocaleString("en-IN")}</strong>
              <p>
                {result.inspections} inspections · ₹
                {result.inspectionCost.toLocaleString("en-IN")}
                <br />
                {result.falseAlarms} unnecessary · ₹
                {(result.falseAlarms * inspection).toLocaleString("en-IN")}{" "}
                included
                <br />
                {result.missed} missed · ₹
                {result.missCost.toLocaleString("en-IN")}
              </p>
            </div>
          );
        })}
      </div>
    </article>
  );
}
type Benchmark = {
  name: string;
  decode: string;
  validation: Metrics;
  test: Metrics;
};
function Benchmarks({
  data,
  current,
  chosen,
}: {
  data: Report;
  current: Metrics;
  chosen: Candidate;
}) {
  const [split, setSplit] = useState<"validation" | "test">("test");
  const old = data.validation?.find(
    (r) =>
      r.name === "random_forest" &&
      r.decode === "validation_gate" &&
      r.threshold === 0.65,
  );
  if (!data.benchmark || !data.prior || !old) return null;
  const rows = [
    {
      label: "TP3 · " + title(chosen.name),
      decision: "Score ≥ " + chosen.threshold,
      metrics: split === "test" ? current : chosen,
    },
    {
      label: "TP2 · Random forest",
      decision: "Score ≥ " + old.threshold,
      metrics: split === "test" ? data.prior : old,
    },
    ...data.benchmark.map((row) => ({
      label: title(row.name),
      decision: title(row.decode),
      metrics: row[split],
    })),
  ];
  const { normal, fault } = summary(rows[0].metrics);
  return (
    <section className="comparisonPanel">
      <div className="comparisonHeading">
        <div>
          <h3>Model comparison</h3>
          <small>
            {(normal + fault).toLocaleString("en-US")} historical vehicles ·{" "}
            {normal.toLocaleString("en-US")} outside the 48-step window ·{" "}
            {fault} within it
          </small>
        </div>
        <div className="splitPicker" role="group" aria-label="Comparison split">
          <button
            aria-pressed={split === "validation"}
            onClick={() => setSplit("validation")}
          >
            Validation
          </button>
          <button
            aria-pressed={split === "test"}
            onClick={() => setSplit("test")}
          >
            Test results
          </button>
        </div>
      </div>
      <div
        className="overflow-auto"
        tabIndex={0}
        role="region"
        aria-label="Model results"
      >
        <table aria-label="Historical models">
          <thead>
            <tr>
              {[
                "Policy",
                "Decision",
                "False alarms",
                "Missed failures",
                "Recall",
                "Macro F1",
                "Mean cost",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const s = summary(r.metrics);
              return (
                <tr key={r.label}>
                  <td>
                    {r.label} {i === 0 && <span>Active</span>}
                  </td>
                  <td>{r.decision}</td>
                  <td>{s.alarms.toLocaleString("en-US")}</td>
                  <td>{s.missed}</td>
                  <td>{pct(1 - s.missed / s.fault)}</td>
                  <td>{r.metrics.macro_f1.toFixed(4)}</td>
                  <td>{r.metrics.challenge_cost_mean.toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        The five upstream rows use their original decisions. Both upstream
        CatBoost models include vehicle IDs. TP2 and TP3 exclude them. Test
        results are retrospective.
      </p>
    </section>
  );
}

function Comparison({ data }: { data: Report }) {
  if (!data.metrics || !data.selection || !data.validation || !data.prior)
    return null;
  const best = data.selection;
  const current = data.metrics[best.name];
  const counts = summary(current),
    old = summary(data.prior);
  return (
    <>
      <div className="bench">
        {[
          [
            "Macro F1",
            current.macro_f1.toFixed(4),
            "Previous " + data.prior.macro_f1.toFixed(6),
          ],
          [
            "False alarms",
            counts.alarms + " / " + counts.normal,
            "Previous " +
              old.alarms +
              " · " +
              pct(counts.alarms / counts.normal) +
              " now",
          ],
          [
            "Missed failures",
            counts.missed + " / " + counts.fault,
            "Previous " + old.missed + " · any class 1–4",
          ],
          [
            "Mean challenge cost",
            current.challenge_cost_mean.toFixed(3),
            "Previous " + data.prior.challenge_cost_mean.toFixed(3),
          ],
        ].map(([label, value, note]) => (
          <div key={label}>
            {label}
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <p className="caution">
        <strong>Fault recall {pct(1 - counts.missed / counts.fault)}.</strong>{" "}
        The model flagged {counts.fault - counts.missed} of {counts.fault}{" "}
        vehicles within 48 steps of failure. False alarms count all alerts on
        class 0. Research use only.
      </p>
      <Benchmarks data={data} current={current} chosen={best} />
      <details>
        <summary>Validation comparison · {data.validation_n} vehicles</summary>
        <p>
          {data.benchmark
            ? "TP3 candidates must reduce both error counts against TP2, preserve macro F1 and keep validation false positives at or below 1%. Fewest misses wins, followed by macro F1 and lower mean cost. These fits exclude vehicle IDs."
            : "Highest five-class macro F1 with at most 5% false alarms among class 0 vehicles. Lower cost breaks ties."}{" "}
          The reactive proxy is a reference only.
        </p>
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                {[
                  "Model",
                  "Decision",
                  "Macro F1",
                  "False alarm rate",
                  "Fault recall",
                  "Mean cost",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data.validation]
                .sort((a, b) => b.macro_f1 - a.macro_f1)
                .map((r) => {
                  const chosen =
                    r.name === best.name && r.decode === best.decode;
                  return (
                    <tr
                      key={r.name + r.decode}
                      className={chosen ? "tone0" : ""}
                    >
                      <td>
                        {title(r.name)}
                        {chosen ? " · Selected" : ""}
                      </td>
                      <td>
                        {title(r.decode)} {r.threshold}
                      </td>
                      <td>{r.macro_f1.toFixed(6)}</td>
                      <td>{pct(r.fpr)}</td>
                      <td>{pct(r.recall)}</td>
                      <td>{r.challenge_cost_mean.toFixed(3)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </details>
      {data.validation
        .filter((v) => v.name === "reactive_baseline")
        .map((v) => (
          <Estimate key={v.name} model={best} proxy={v} />
        ))}
    </>
  );
}
type Report = {
  benchmark?: Benchmark[];
  validation?: Candidate[];
  selection?: Candidate;
  validation_n?: number;
  prior?: Metrics;
  mode: string;
  source: string;
  classes: string[];
  model?: string;
  n?: number;
  metrics?: Record<string, Metrics>;
  replay: { id: string; step: number }[];
};
export function Lab() {
  const [data, set] = useState<Report>(),
    [result, show] = useState<{
      prediction: number;
      fault_score?: number;
      costs: number[];
      proxy_evidence: string;
      previous?: number;
      detector_scores?: Record<string, number>;
      baseline: number;
      actual: number;
    }>(),
    [error, fail] = useState(false),
    [pending, busy] = useState(false),
    [index, pick] = useState(0);
  function load() {
    fail(false);
    show(undefined);
    pick(0);
    request("/lab/metadata")
      .then((r) => r.json())
      .then(set)
      .catch(() => fail(true));
  }
  useEffect(load, []);
  if (error)
    return (
      <section className="panel">
        <h2>
          Prediction service unavailable<button onClick={load}>Retry</button>
        </h2>
      </section>
    );
  if (!data) return <p>Checking model artifacts…</p>;
  return (
    <section className="panel lab">
      <h2>
        <Database />
        Scania Component X{" "}
        <span className={"badge tone" + (data.model ? 0 : 1)}>{data.mode}</span>
      </h2>
      <p>{data.source} · Separate from live telemetry</p>
      {interview && (
        <p>
          Recorded TP3 model scores · Decision recalculated in this browser.
          Derived from{" "}
          <a
            href="https://doi.org/10.5878/bnh5-ka77"
            target="_blank"
            rel="noreferrer"
          >
            Scania Component X
          </a>{" "}
          (CC BY 4.0).
        </p>
      )}
      <Comparison data={data} />
      <article>
        <h3>Time to failure · dataset steps</h3>
        <div className="entry">
          {data.classes.map((x, i) => (
            <span key={i}>
              Class {i} · {x}
            </span>
          ))}
        </div>
        <select
          disabled={pending}
          aria-label="Replay"
          value={index}
          onChange={(e) => {
            show(undefined);
            pick(+e.target.value);
          }}
        >
          {data.replay.map((r, i) => (
            <option value={i} key={r.id}>
              {r.id} · step {Number(r.step.toFixed(2))}
            </option>
          ))}
        </select>
        {data.model ? (
          <button
            className="primary"
            disabled={pending}
            onClick={async () => {
              busy(true);
              try {
                const r = await request("/lab/predict", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id: data.replay[index].id }),
                });
                if (!r.ok) throw Error();
                show(await r.json());
              } catch {
                fail(true);
              } finally {
                busy(false);
              }
            }}
          >
            {interview
              ? "Replay historical prediction"
              : "Run historical inference"}
          </button>
        ) : (
          <p>
            Fixture navigation only. No trained predictions or evaluation
            metrics. Run <code>bash scripts/train .local/Dataset</code> and
            restart ML.
          </p>
        )}
        {result && (
          <p>
            {result.fault_score != null && (
              <>
                Fault score {result.fault_score.toFixed(3)} · Uncalibrated ·{" "}
                {title(data.selection?.decode ?? "expected_cost_minimization")}{" "}
                {data.selection?.threshold}
                <br />
              </>
            )}
            {result.detector_scores && (
              <>
                TP2 predicted class {result.previous}.{" "}
                {data.selection?.name === "trend_blend"
                  ? "TP3 weights recent rates at 50% and each histogram score at 25%."
                  : data.selection?.name === "share_blend"
                    ? "TP3 averages both histogram scores."
                    : "TP3 uses the " +
                      title(data.selection?.name ?? "") +
                      " score."}{" "}
                At or above the cutoff, the TP2 forest selects the failure
                window.
                <br />
                {Object.entries(result.detector_scores)
                  .map(([key, value]) => title(key) + " " + value.toFixed(3))
                  .join(" · ")}
                <br />
              </>
            )}
            Estimated challenge costs by class (0–4) ·{" "}
            {result.costs.join(" / ")}
            <br />
            Reactive proxy evidence · {result.proxy_evidence}
          </p>
        )}
        {result && (
          <h3>
            Predicted class {result.prediction} (
            {data.classes[result.prediction]} steps) · Diagnostic proxy{" "}
            {result.baseline} · Observed {result.actual}
          </h3>
        )}
      </article>
      {data.metrics && (
        <>
          <p>
            {data.model} · {data.n} historical test vehicles · Rows are actual
            classes 0–4, columns predicted 0–4
          </p>
          <small>
            The diagnostic proxy counts unusual sensor readings. The classifier
            uses anonymized history and specifications. Lower challenge cost is
            better.
          </small>
          <div className="trends">
            {Object.entries(data.metrics).map(([name, m]) => (
              <article key={name}>
                <h3>{title(name)}</h3>Macro F1 {m.macro_f1} · Mean challenge
                cost {m.challenge_cost_mean}
                <table aria-label={name + " confusion matrix"}>
                  <thead>
                    <tr>
                      <th>Actual</th>
                      {[0, 1, 2, 3, 4].map((i) => (
                        <th key={i}>{i}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {m.matrix.map((row, i) => (
                      <tr key={i}>
                        <th>{i}</th>
                        {row.map((x, j) => (
                          <td key={j} className={i === j ? "tone0" : ""}>
                            {x}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
