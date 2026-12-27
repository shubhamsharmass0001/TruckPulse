import { useState, useEffect } from "react";
import { Database } from "lucide-react";

type Metrics = {
  macro_f1: number;
  challenge_cost_mean: number;
  matrix: number[][];
};
type Report = {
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
          <p className="caution">
            False alarms · {Object.values(data.metrics)[0].matrix[0][4]} of{" "}
            {Object.values(data.metrics)[0].matrix[0].reduce(
              (a, b) => a + b,
              0,
            )}{" "}
            class 0 vehicles were predicted as class 4. Research use only.
          </p>
          <div className="trends">
            {Object.entries(data.metrics).map(([name, m]) => (
              <article key={name}>
                <h3>{name}</h3>Macro F1 {m.macro_f1} · Mean challenge cost{" "}
                {m.challenge_cost_mean}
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
