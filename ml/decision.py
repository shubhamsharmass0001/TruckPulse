"""Shared validation and online policy. Score cutoffs are not calibrated probabilities."""

import numpy as np
from maintenance_prediction import modeling as m

LIMIT = 0.05
ALARM_BUDGET = 0.01
GATE = "validation_gate"


def probabilities(model, x):
    if hasattr(model, "stage1_model_"):
        risk = model.stage1_model_.predict_proba(x)[:, 1]
        assert list(model.stage2_model_.classes_) == [1, 2, 3, 4]
        return np.column_stack(
            [1 - risk, risk[:, None] * model.stage2_model_.predict_proba(x)]
        )
    assert list(model.classes_) == list(range(5))
    return model.predict_proba(x)


def gate(scores, threshold):
    return np.where(1 - scores[:, 0] >= threshold, 1 + scores[:, 1:].argmax(axis=1), 0)


def predict(model, x, decode, threshold=None):
    if decode == GATE:
        return gate(probabilities(model, x), threshold)
    return m.generate_predictions(model, x, decode)


def stats(y, pred):
    matrix = np.bincount(
        5 * np.asarray(y, dtype=int) + np.asarray(pred, dtype=int), minlength=25
    ).reshape(5, 5)
    denom = matrix.sum(axis=0) + matrix.sum(axis=1)
    f1 = 2 * matrix.diagonal() / np.maximum(denom, 1)
    cost = sum(
        matrix[i, j] * m.CHALLENGE_COST_MATRIX[i][j] for i in range(5) for j in range(5)
    )
    return dict(
        matrix=matrix.tolist(),
        macro_f1=round(float(f1.mean()), 6),
        challenge_cost_mean=round(float(cost / len(y)), 6),
        false_alarms=int(matrix[0, 1:].sum()),
        fpr=float(matrix[0, 1:].sum() / matrix[0].sum()),
        missed=int(matrix[1:, 0].sum()),
        recall=float(matrix[1:, 1:].sum() / matrix[1:].sum()),
    )


def rank(row):
    return (-row["macro_f1"], row["challenge_cost_mean"], row["fpr"])


def compare(name, model, x, y):
    def row(decode, pred, threshold=None):
        return dict(name=name, decode=decode, threshold=threshold, **stats(y, pred))

    results = [row(m.ESTIMATOR_PREDICT, predict(model, x, m.ESTIMATOR_PREDICT))]
    if name == "reactive_baseline":
        return results
    if hasattr(model, "predict_proba"):
        results.append(
            row(m.EXPECTED_COST_PREDICT, predict(model, x, m.EXPECTED_COST_PREDICT))
        )
    scores = probabilities(model, x)
    grid = [row(GATE, gate(scores, t), t) for t in [i / 100 for i in range(1, 100)]]
    eligible = [r for r in grid if r["fpr"] <= LIMIT]
    if eligible:
        results.append(min(eligible, key=rank))
    return results


def select(rows):
    if any(r["name"].startswith("share_") for r in rows):
        prior = next(
            (
                r
                for r in rows
                if r["name"] == "random_forest"
                and r["decode"] == GATE
                and r["threshold"] == 0.65
            ),
            None,
        )
        if prior is None:
            raise ValueError("Cannot verify TP2 validation baseline at 0.65")
        eligible = [
            r
            for r in rows
            if r["name"] != "reactive_baseline"
            and r["fpr"] <= ALARM_BUDGET
            and r["false_alarms"] < prior["false_alarms"]
            and r["missed"] < prior["missed"]
            and r["macro_f1"] >= prior["macro_f1"]
        ]
        return min(eligible, key=lambda r: (r["missed"], *rank(r)), default=prior)
    # Reproduce the archived revision 2 selection protocol.
    return min(
        (r for r in rows if r["name"] != "reactive_baseline" and r["fpr"] <= LIMIT),
        key=rank,
    )
