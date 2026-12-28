"""Compare upstream CLI artifacts with TruckPulse's signed input and splits."""

import hashlib
import json
from pathlib import Path

import pandas as pd
from sklearn.metrics import confusion_matrix

from ml.verify_analysis import read_checkpoint
from ml.cache import fingerprint
from ml.decision import stats
from maintenance_prediction.modeling import evaluate_predictions


class CSVHash:
    """Digest the signed frames in upstream CSV format without another disk copy."""

    def __init__(self):
        self.digest = hashlib.sha256()

    def write(self, text):
        self.digest.update(text.encode("utf-8"))
        return len(text)


def verify_features(out):
    inputs = fingerprint(Path(".local/Dataset"))
    assert len(inputs) == 9
    assert inputs == json.loads(Path("docs/metrics.json").read_text())["input_sha256"]
    frames = read_checkpoint("features", (inputs, "bef9202-v3"))
    vehicles = set()
    labels = {}
    for split, size in (("train", 31850), ("validation", 5046), ("test", 5045)):
        frame = frames.pop(split)
        assert frame.shape == (size, 435)
        ids = set(frame.vehicle_id)
        assert not vehicles.intersection(ids), split
        vehicles.update(ids)
        expected = CSVHash()
        frame.to_csv(expected, index=False)
        with (out / "features" / f"{split}_features.csv").open("rb") as file:
            actual = hashlib.file_digest(file, "sha256")
        assert actual.digest() == expected.digest.digest(), split
        print("PASS", split, frame.shape, actual.hexdigest())
        labels[split] = frame[["vehicle_id", "class_label"]].copy()
    return labels


def verify_reports(out, labels):
    reports = out / "reports"
    assert "Loaded cached feature tables" in (out / "run.log").read_text()
    metrics = json.loads((reports / "metrics.json").read_text())
    assert set(metrics) == {
        "reactive_baseline",
        "logistic_regression",
        "random_forest",
        "catboost",
        "catboost_two_stage",
    }
    comparison = []
    for name, results in metrics.items():
        entry = dict(name=name, decode=results["training_setup"]["prediction_decoding"])
        assert (out / "models" / f"{name}.joblib").stat().st_size > 0
        for split in ("validation", "test"):
            prefix = f"{name}_{split}"
            predictions = pd.read_csv(reports / f"{prefix}_predictions.csv")
            assert predictions.vehicle_id.tolist() == labels[split].vehicle_id.tolist()
            assert predictions.true_label.tolist() == labels[split].class_label.tolist()
            truth, pred = predictions.true_label, predictions.predicted_label
            assert pred.isin(range(5)).all()
            assert evaluate_predictions(truth, pred) == results[split]
            matrix = pd.read_csv(
                reports / f"{prefix}_confusion_matrix.csv", index_col=0
            )
            expected = confusion_matrix(truth, pred, labels=range(5))
            assert matrix.values.tolist() == expected.tolist()
            entry[split] = stats(truth, pred)
            print("PASS", prefix, len(predictions), results[split]["macro_f1"])
        comparison.append(entry)
    return comparison


if __name__ == "__main__":
    output = Path(".local/cli-audit")
    import sys

    archive = Path("docs/upstream-benchmark.json")
    benchmark = dict(
        input_sha256=fingerprint(Path(".local/Dataset")),
        models=verify_reports(output, verify_features(output)),
    )
    if sys.argv[1:] == ["--export"]:
        archive.write_text(json.dumps(benchmark, indent=2) + "\n")
    assert json.loads(archive.read_text()) == benchmark
