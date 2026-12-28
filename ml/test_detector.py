import json
from pathlib import Path
import unittest

import numpy as np
import pandas as pd

from ml.app import ROOT
from ml.decision import GATE, gate, select, stats
from ml.detector import GROUPS, combine, cutoff, shares, temporal_inputs
from ml.recent import summarize


def report(filename):
    return json.loads((Path(ROOT) / "docs" / filename).read_text())


class Detector(unittest.TestCase):
    def test_scale_and_identifier_invariance(self):
        x = pd.DataFrame(
            {f"{group}_{i}_last": [i, 10 * i, 0] for group in GROUPS for i in [1, 2]}
        )
        hist = shares(x.assign(vehicle_id=[1, 2, 3], class_label=[0, 4, 1]))
        self.assertEqual(list(hist.columns), list(x.columns))
        np.testing.assert_allclose(hist.iloc[0], hist.iloc[1])
        np.testing.assert_equal(hist.iloc[2].to_numpy(), 0)
        with self.assertRaises(ValueError):
            temporal_inputs(x, pd.DataFrame(index=[2, 1, 0]))

    def test_future_readings_do_not_change_resolution(self):
        ticks = np.array([1.0, 2.0, 4.0])
        values = np.array([[4.0, 8.0], [8.0, 12.0], [9.0, 15.0]])
        names = ["167_0", "167_1"]
        ends = np.array([1])
        actual = summarize(values, ticks, names, ends)
        np.testing.assert_array_equal(
            actual, summarize(values[:2], ticks[:2], names, ends)
        )
        np.testing.assert_allclose(actual[0], [1, 1.5, 1, 1, 1, 1, 1, 1])

    def test_budget_excludes_tied_negatives(self):
        risk = np.array([0.812, 0.812] + [0.1] * 98 + [0.95])
        labels = np.array([0] * 100 + [4])
        self.assertEqual(cutoff(risk, labels), 0.813)

    def test_timing_distribution_and_empty_window(self):
        scores = np.array([[1.0, 0, 0, 0, 0], [0.9, 0, 0.08, 0, 0.02]])
        combined = combine(scores, np.array([0.25, 0.5]))
        np.testing.assert_allclose(combined.sum(axis=1), 1.0)
        np.testing.assert_equal(gate(combined, 0.5), [0, 2])

    def test_promotion_requires_both_errors_and_f1(self):
        old = dict(
            name="random_forest",
            decode=GATE,
            threshold=0.65,
            missed=128,
            false_alarms=82,
            macro_f1=0.21,
            fpr=0.017,
            challenge_cost_mean=10.0,
        )
        new = dict(
            old,
            name="share_forest",
            threshold=0.33,
            missed=125,
            false_alarms=49,
            fpr=0.01,
        )
        for change in (
            dict(missed=128),
            dict(false_alarms=82),
            dict(fpr=0.011),
            dict(macro_f1=0.20),
        ):
            self.assertEqual(select([old, dict(new, **change)]), old)
        self.assertEqual(
            select([old, new, dict(new, name="share_extra", missed=126, macro_f1=0.3)]),
            new,
        )
        with self.assertRaises(ValueError):
            select([new])

    def test_release_evidence(self):
        current, old, archive = map(
            report, ("metrics.json", "metrics-v2.json", "upstream-benchmark.json")
        )
        self.assertEqual(current["input_sha256"], old["input_sha256"])
        self.assertEqual(current["input_sha256"], archive["input_sha256"])
        self.assertEqual(current["benchmark"], archive["models"])
        self.assertEqual(len({r["name"] for r in current["benchmark"]}), 5)
        selected = select(current["validation"])
        self.assertEqual(selected, current["selection"])
        self.assertIn(old["selection"], current["validation"])
        self.assertEqual(old["metrics"]["random_forest"], current["prior"])
        active = current["metrics"][selected["name"]]
        for key in ("missed", "false_alarms"):
            self.assertLess(active[key], current["prior"][key])
            self.assertLess(selected[key], old["selection"][key])
        for split, pair in (
            ("validation", [selected, old["selection"]]),
            ("test", [active, current["prior"]]),
        ):
            for row in pair + [r[split] for r in archive["models"]]:
                counts = np.array(row["matrix"])
                self.assertEqual(
                    counts.sum(), current["n" if split == "test" else "validation_n"]
                )
                truth, pred = np.repeat(
                    np.indices((5, 5)).reshape(2, -1), counts.flatten(), axis=1
                )
                for metric, value in stats(truth, pred).items():
                    self.assertEqual(row[metric], value)
