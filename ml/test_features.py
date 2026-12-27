import unittest
import numpy as np
import pandas as pd
from ml import app
from maintenance_prediction.features import (
    select_training_snapshots,
    summarize_vehicle_snapshot,
)


class Features(unittest.TestCase):
    def test_right_censor(self):
        assert select_training_snapshots(np.array([1, 52, 94, 100]), 100, 0) == [(0, 0)]

    def test_no_future(self):
        frame = pd.DataFrame(dict(vehicle_id=[1, 1], time_step=[1, 2], a=[2.0, 100.0]))
        values = summarize_vehicle_snapshot(frame, ["a"], 0, pd.Series(dtype=float))
        assert values["a_mean"] == values["a_last"] == 2
        assert "class_label" not in values

    def test_bad_schema(self):
        with self.assertRaises(ValueError):
            app.infer(dict(x=pd.DataFrame({"rpm": [45]}), columns=["a_last"]), 0)
