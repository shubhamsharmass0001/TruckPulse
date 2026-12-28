"""Re-score signed fit checkpoints without modifying a model or the report."""

from io import BytesIO
import hmac
import json
from pathlib import Path
import sys
import joblib
from ml.app import sign
from ml.cache import fingerprint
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
    for name in dict.fromkeys(r["name"] for r in report["validation"]):
        candidate = read_checkpoint(name, fits)
        policies.extend(compare(name, candidate, valid[keys], labels))
        del candidate
    assert policies == report["validation"]
    winner = select(policies)
    assert winner == report["selection"]
    selected = read_checkpoint(winner["name"], fits)
    preds = predict(selected, test[keys], winner["decode"], winner["threshold"])
    proxy = read_checkpoint("reactive_baseline", fits).predict(test[keys])
    assert stats(observed, preds) == report["metrics"][winner["name"]]
    assert stats(observed, proxy) == report["metrics"]["Reactive diagnostic proxy"]
    print(
        "PASS 9 input hashes, independent splits,",
        len(policies),
        "validation policies and both held-out matrices",
    )


if __name__ == "__main__":
    verify(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".local/Dataset"))
