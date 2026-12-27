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
      <details>
        <summary>Validation comparison · {data.validation_n} vehicles</summary>
        <p>
          Highest five-class macro F1 with at most 5% false alarms among class 0
          vehicles. Lower cost breaks ties. The reactive proxy is a reference
          only.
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
    fetch("/lab/metadata")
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
                const r = await fetch("/lab/predict", {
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
            Run historical inference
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
            {data.model} · {data.n} held-out vehicles · Rows are actual classes
            0–4, columns predicted 0–4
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
