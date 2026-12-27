import unittest
import numpy as np
from ml import app
from ml.decision import stats, gate, select
from maintenance_prediction.modeling import evaluate_predictions


class Selection(unittest.TestCase):
    def test_alarm_denominator_and_cost(self):
        y = np.array([0, 0, 0, 1, 2, 3, 4])
        p = np.array([1, 4, 0, 0, 2, 1, 4])
        row = stats(y, p)
        self.assertEqual(row["false_alarms"], 2)
        self.assertEqual(row["missed"], 1)
        self.assertAlmostEqual(row["fpr"], 2 / 3)
        self.assertEqual(row["recall"], 0.75)
        reference = evaluate_predictions(y, p)
        for metric in ["macro_f1", "challenge_cost_mean"]:
            self.assertEqual(row[metric], reference[metric])

    def test_guardrail_and_ties(self):
        def candidate(name, f1, fpr, cost):
            return dict(name=name, macro_f1=f1, fpr=fpr, challenge_cost_mean=cost)

        rows = [
            candidate("reactive_baseline", 0.8, 0, 1),
            candidate("noisy", 0.7, 0.051, 1),
            candidate("costly", 0.6, 0.01, 12),
            candidate("best", 0.6, 0.05, 9),
        ]
        self.assertEqual(select(rows)["name"], "best")

    def test_cutoff(self):
        scores = np.array([[0.5, 0.1, 0.1, 0.2, 0.1], [0.6, 0.1, 0.2, 0.05, 0.05]])
        np.testing.assert_equal(gate(scores, 0.5), [3, 0])

    def test_artifact_policy(self):
        if not app.bundle or "selection" not in app.metadata():
            self.skipTest("No revision 2 artifact")
        meta = app.metadata()
        self.assertEqual(select(meta["validation"]), meta["selection"])
        self.assertEqual(
            sum(map(sum, meta["metrics"][meta["selection"]["name"]]["matrix"])),
            meta["n"],
        )
