"""Re-score signed fit checkpoints without modifying a model or the report."""

from io import BytesIO
import hmac
import json
from pathlib import Path
import sys
import joblib
import pandas as pd
from ml.app import sign
from ml.cache import fingerprint
from ml.detector import ForestPolicy, compare_detectors, REVISION
from ml.recent import REVISION as RATES_REVISION
from ml.decision import compare, select, stats, predict
from maintenance_prediction.modeling import split_features_and_target


def read_checkpoint(name, expected_key):
    path = Path("artifacts/checkpoints") / (name + ".bin")
    data = path.read_bytes()
    if not hmac.compare_digest(data[:32], sign(data[32:])):
        raise ValueError("Invalid signature for " + name)
    key, obj = joblib.load(BytesIO(data[32:]))
    if key != expected_key:
        raise ValueError("Checkpoint inputs changed for " + name)
    return obj


def verify(root):
    report = json.loads(Path("docs/metrics.json").read_text())
    hashes = fingerprint(root)
    assert len(hashes) == 9 and hashes == report["input_sha256"]
    key = (hashes, "bef9202-v3")
    tables = read_checkpoint("features", key)
    train, _ = split_features_and_target(tables.pop("train"))
    valid, labels = split_features_and_target(tables.pop("validation"))
    test, observed = split_features_and_target(tables.pop("test"))
    assert len(valid) == 5046 and len(test) == 5045
    for a, b in [(train, valid), (train, test), (valid, test)]:
        assert not set(a.vehicle_id) & set(b.vehicle_id)
    keys = train.drop(columns="vehicle_id").columns
    del train
    fits = (key, "no-id-v1")
    policies = []
    for name in (
        "reactive_baseline",
        "logistic_regression",
        "random_forest",
        "catboost",
        "catboost_two_stage",
    ):
        candidate = read_checkpoint(name, fits)
        policies.extend(compare(name, candidate, valid[keys], labels))
        del candidate
    forest = read_checkpoint("random_forest", fits)
    detectors = read_checkpoint("share_detectors", (key, REVISION))
    temporal = read_checkpoint("rate_boost", (key, REVISION, RATES_REVISION))

    def augmented(split, frame):
        recent = read_checkpoint("recent_" + split, (key, RATES_REVISION))
        return pd.concat([frame[keys], recent], axis=1)

    policy = ForestPolicy(forest, detectors, temporal, "trend_blend")
    policies.extend(compare_detectors(policy, augmented("validation", valid), labels))
    assert policies == report["validation"]
    winner = select(policies)
    assert winner == report["selection"]
    policy.name = winner["name"]
    prior = predict(forest, test[keys], "validation_gate", 0.65)
    assert stats(observed, prior) == report["prior"]
    assert (
        report["benchmark"]
        == json.loads(Path("docs/upstream-benchmark.json").read_text())["models"]
    )
    preds = predict(
        policy, augmented("test", test), winner["decode"], winner["threshold"]
    )
    proxy = read_checkpoint("reactive_baseline", fits).predict(test[keys])
    assert stats(observed, preds) == report["metrics"][winner["name"]]
    assert stats(observed, proxy) == report["metrics"]["Reactive diagnostic proxy"]
    print(
        "PASS 9 input hashes, independent splits,",
        len(policies),
        "validation policies and all three test matrices",
    )


if __name__ == "__main__":
    verify(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".local/Dataset"))
