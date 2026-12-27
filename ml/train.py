import hashlib
import json
import shutil
import sys
from io import BytesIO
from pathlib import Path
import importlib.util

root = Path(sys.argv[1])
sizes = {"train": 1219209878, "test": 214897259, "validation": 215593159}
for name in ["joblib", "pandas", "sklearn", "fastapi", "numpy"]:
    if not importlib.util.find_spec(name):
        sys.exit("Missing " + name + " · install ml/requirements.txt")
for split, size in sizes.items():
    for suffix in [
        "operational_readouts",
        "specifications",
        "tte" if split == "train" else "labels",
    ]:
        path = root / "data" / f"{split}_{suffix}.csv"
        if not path.is_file() or not path.stat().st_size:
            sys.exit("Missing " + str(path))
        if suffix == "operational_readouts" and path.stat().st_size != size:
            sys.exit("Expected complete v3 CSV: " + str(path))
if shutil.disk_usage(".").free < 512 * 1024**2:
    sys.exit("Need 512 MiB free after download")

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import confusion_matrix
from ml.app import CLASSES, FILE, infer, sign
from maintenance_prediction.features import build_feature_tables
from maintenance_prediction import modeling as m
from obdii_comparison.main import (
    build_comparison_prediction_table,
    ReactiveBaselineExplainer,
)

print("Building original chronological snapshots")
tables = build_feature_tables(root, chunksize=10000)
x, y = m.split_features_and_target(tables.pop("train"))
v, vy = m.split_features_and_target(tables.pop("validation"))
z, zy = m.split_features_and_target(tables.pop("test"))
if any(set(a.vehicle_id) & set(b.vehicle_id) for a, b in [(x, v), (x, z), (v, z)]):
    raise ValueError("Vehicle overlap")
if len(z) != 5045 or len(v) != 5046:
    raise ValueError("Incomplete held-out files")
for frame in [v, z]:
    if set(frame.columns) != set(x.columns):
        raise ValueError("Feature set mismatch")
v, z = v[x.columns], z[x.columns]
print("Fitting", x.shape)
models = m.build_models(*m.infer_feature_groups(x))
name = "logistic_regression"
model = models[name].estimator.fit(x, y)
base = models["reactive_baseline"].estimator.fit(x, y)
scores = {
    d: m.evaluate_predictions(vy, m.generate_predictions(model, v, d))[
        "challenge_cost_mean"
    ]
    for d in [m.EXPECTED_COST_PREDICT, m.ESTIMATOR_PREDICT]
}
decode = min(scores, key=scores.get)
print("Validation", scores, decode)
pred = m.generate_predictions(model, z, decode)
reactive = base.predict(z)


def evaluate(values):
    result = m.evaluate_predictions(zy, values)
    return dict(
        matrix=confusion_matrix(zy, values, labels=range(5)).tolist(),
        macro_f1=result["macro_f1"],
        challenge_cost_mean=result["challenge_cost_mean"],
    )


metrics = {
    "Logistic regression": evaluate(pred),
    "Reactive diagnostic proxy": evaluate(reactive),
}


def predictions(values):
    return pd.DataFrame(
        dict(vehicle_id=z.vehicle_id, true_label=zy, predicted_label=values)
    )


details = ReactiveBaselineExplainer(
    base.feature_columns_,
    base.reference_mean_,
    np.clip(base.reference_std_, 1e-6, None),
    base.normal_z,
).explain_predictions(z, predictions(reactive))
comparison = build_comparison_prediction_table(
    ai_model=name,
    ai_prediction_tables={name: {"test": predictions(pred)}},
    baseline_detail_frame=details,
    split="test",
)
assert comparison.ai_prediction.tolist() == pred.tolist()
idx = [i for label in range(5) for i in np.flatnonzero(zy.to_numpy() == label)[:3]]
rows = z.iloc[idx]
report = dict(
    model="Mirzzo bef9202 · " + name + " · " + decode,
    source="Scania Component X · v3 · official test split",
    classes=CLASSES,
    metrics=metrics,
    n=len(z),
    validation_cost=scores,
    replay=[
        dict(id="SCANIA-" + str(int(r.vehicle_id)), step=float(r.last_time_step))
        for r in rows.itertuples()
    ],
)
bundle = dict(
    report=report,
    x=rows,
    model=model,
    decode=decode,
    columns=list(z.columns),
    types=z.dtypes.astype(str).tolist(),
    reasons=comparison.rule_trigger_summary.iloc[idx].astype(str).tolist(),
    offline=pred[idx].tolist(),
    baseline=reactive[idx].tolist(),
    actual=zy.iloc[idx].tolist(),
)
for i in range(len(rows)):
    infer(bundle, i)
buf = BytesIO()
joblib.dump(bundle, buf)
blob = buf.getvalue()
FILE.parent.mkdir(exist_ok=True)
FILE.with_suffix(".tmp").write_bytes(sign(blob) + blob)
FILE.with_suffix(".tmp").replace(FILE)
report.pop("replay")
report["input_sha256"] = {
    p.name: hashlib.file_digest(p.open("rb"), "sha256").hexdigest()
    for p in sorted((root / "data").glob("*.csv"))
}
Path("docs/metrics.json").write_text(json.dumps(report, indent=2))
print(metrics)
