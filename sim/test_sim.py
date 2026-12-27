from sim.run import signals
import unittest


class Signals(unittest.TestCase):
    def test_scenarios(self):
        for scenario, key, value in [
            ("Overheating", "coolant", 110),
            ("Battery", "battery", 22),
            ("Oil pressure", "oil", 1),
        ]:
            a = dict(id="TP-101", scenario=scenario, changed=10)
            x, g = signals(a, 20)
            assert abs(x[key] - value) < 5 and g["timestamp"] == x["ts"]
            assert signals(a, 20) == (x, g)

    def test_gps(self):
        assert signals(dict(id="TP-102", scenario="GPS loss", changed=1), 2)[1] is None
