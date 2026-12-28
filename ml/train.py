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
from ml.detector import ForestPolicy, fit_detectors, fit_temporal, compare_detectors
from ml.recent import rates

from maintenance_prediction import modeling as m
from obdii_comparison.main import (
    build_comparison_prediction_table,
    ReactiveBaselineExplainer,
)

print("Building original chronological snapshots")
key, tables = features(root)
prior = json.loads(Path("docs/metrics-v2.json").read_text())
archive = json.loads(Path("docs/upstream-benchmark.json").read_text())
if prior["input_sha256"] != key[0] or archive["input_sha256"] != key[0]:
    raise ValueError("Scania inputs differ from the reference runs")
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
timing = fit("random_forest", key, train, y, valid, vy)
detectors = fit_detectors(key, x, y)
temporal = fit_temporal(key, x, y, rates(root, "train", x, key))
augmented = pd.concat([valid, rates(root, "validation", v, key)], axis=1)
validation.extend(
    compare_detectors(
        ForestPolicy(timing, detectors, temporal, "trend_blend"), augmented, vy
    )
)
winner = select(validation)
name = winner["name"]
decode = winner["decode"]
threshold = winner["threshold"]
print("Validation selection", winner)
if name not in (
    "share_forest",
    "share_extra",
    "share_blend",
    "rate_boost",
    "trend_blend",
):
    raise ValueError("No verified challenger, retaining existing deployment")
model = ForestPolicy(timing, detectors, temporal, name)
base = fit("reactive_baseline", key, train, y, valid, vy)
original = z.drop(columns="vehicle_id")
test = pd.concat([original, rates(root, "test", z, key)], axis=1)
pred = predict(model, test, decode, threshold)
previous = predict(timing, original, "validation_gate", 0.65)
old = stats(zy, previous)
if old != prior["metrics"]["random_forest"]:
    raise ValueError("TP2 reference mismatch")
reactive = base.predict(original)
metrics = {name: stats(zy, pred), "Reactive diagnostic proxy": stats(zy, reactive)}


if not all(metrics[name][k] < old[k] for k in ("false_alarms", "missed")):
    raise ValueError("Locked model failed the two-error release check")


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
    # The upstream adapter supports its own model families. Use the
    # actual TP2 forest for it, then align TP3 separately by vehicle.
    ai_model="random_forest",
    ai_prediction_tables={"random_forest": {"test": predictions(previous)}},
    baseline_detail_frame=details,
    split="test",
)
comparison = comparison.merge(
    predictions(pred)[["vehicle_id", "predicted_label"]],
    on="vehicle_id",
    validate="one_to_one",
)
assert comparison.ai_prediction.tolist() == previous.tolist()
assert comparison.predicted_label.tolist() == pred.tolist()
# Include caught and missed examples, without changing aggregate evaluation.
idx = []
for label in range(5):
    pool = np.flatnonzero(zy.to_numpy() == label)
    picks = [
        group[0]
        for group in (pool[pred[pool] != 0], pool[pred[pool] == 0])
        if len(group)
    ]
    idx.extend(list(dict.fromkeys([*picks, *pool]))[:3])
rows = test.iloc[idx]
report = dict(
    prior=old,
    benchmark=archive["models"],
    model="TP3 · Mirzzo bef9202 · "
    + name
    + " · "
    + decode
    + (f" ≥ {threshold:.3f}" if threshold is not None else ""),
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
    previous=previous[idx].tolist(),
    offline=pred[idx].tolist(),
    baseline=reactive[idx].tolist(),
    actual=zy.iloc[idx].tolist(),
)
for i in range(len(rows)):
    infer(bundle, i)
buf = BytesIO()
joblib.dump(bundle, buf, compress=2)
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
