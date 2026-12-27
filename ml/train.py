import hashlib
import json
import shutil
import sys
from io import BytesIO
from pathlib import Path
import importlib.util

root = Path(sys.argv[1])
sizes = {"train": 1219209878, "test": 214897259, "validation": 215593159}
for name in ["joblib", "pandas", "sklearn", "fastapi", "numpy", "catboost"]:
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
from ml.compare import fit
from ml.cache import features
from ml.decision import compare, select, predict, stats
from ml.app import CLASSES, FILE, infer, sign

from maintenance_prediction import modeling as m
from obdii_comparison.main import (
    build_comparison_prediction_table,
    ReactiveBaselineExplainer,
)

print("Building original chronological snapshots")
key, tables = features(root)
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
train = x.drop(columns="vehicle_id")
valid = v.drop(columns="vehicle_id")
validation = []
names = [
    "reactive_baseline",
    "logistic_regression",
    "random_forest",
    "catboost",
    "catboost_two_stage",
]
for candidate in names:
    challenger = fit(candidate, key, train, y, valid, vy)
    validation.extend(compare(candidate, challenger, valid, vy))
    print(
        candidate,
        [
            (r["decode"], r["macro_f1"], r["fpr"])
            for r in validation
            if r["name"] == candidate
        ],
    )
    del challenger
winner = select(validation)
name = winner["name"]
decode = winner["decode"]
threshold = winner["threshold"]
if name == "catboost_two_stage" and decode == m.ESTIMATOR_PREDICT:
    threshold = float(fit(name, key, train, y, valid, vy).fault_threshold_)
print("Selected", winner)
model = fit(name, key, train, y, valid, vy)
base = fit("reactive_baseline", key, train, y, valid, vy)
test = z.drop(columns="vehicle_id")
pred = predict(model, test, decode, threshold)
reactive = base.predict(test)
metrics = {name: stats(zy, pred), "Reactive diagnostic proxy": stats(zy, reactive)}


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
rows = test.iloc[idx]
prior = json.loads(Path("docs/metrics-v1.json").read_text())
if prior["input_sha256"] != key[0]:
    raise ValueError("Scania input hashes differ from the reference run")
report = dict(
    prior=prior["metrics"]["Logistic regression"],
    model="TP2 · Mirzzo bef9202 · "
    + name
    + " · "
    + decode
    + (f" ≥ {threshold:.2f}" if threshold is not None else ""),
    source="Scania Component X · v3 · official test split",
    classes=CLASSES,
    metrics=metrics,
    n=len(z),
    validation=validation,
    validation_n=len(v),
    selection=winner,
    replay=[
        dict(id="SCANIA-" + str(int(r.vehicle_id)), step=float(r.last_time_step))
        for r in z.iloc[idx].itertuples()
    ],
)
bundle = dict(
    report=report,
    x=rows,
    model=model,
    decode=decode,
    threshold=threshold,
    columns=list(test.columns),
    types=test.dtypes.astype(str).tolist(),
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
from ml.app import load
from ml.schema import Metadata

verified = load(FILE.with_suffix(".tmp"))
Metadata(mode="Historical · trained", **verified["report"])
FILE.with_suffix(".tmp").replace(FILE)
report.pop("replay")
report["input_sha256"] = {
    p.name: hashlib.file_digest(p.open("rb"), "sha256").hexdigest()
    for p in sorted((root / "data").glob("*.csv"))
}
Path("docs/metrics.json").write_text(json.dumps(report, indent=2))
print(metrics)
