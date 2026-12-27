import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from ml import app

client = TestClient(app.app)


class Lab(unittest.TestCase):
    @patch.object(app, "bundle", None)
    def test_missing(self):
        assert "metrics" not in client.get("/metadata").json()
        assert client.post("/predict", json={"id": "FIXTURE-1"}).status_code == 503

    def test_reject_live(self):
        for body in [{"id": "TP-101"}, {"id": "SCANIA-2", "rpm": 3000}]:
            assert client.post("/predict", json=body).status_code == 422

    def test_parity(self):
        if app.bundle is None:
            self.skipTest("Missing verified local artifact")
        for i, row in enumerate(app.replay()):
            assert (
                client.post("/predict", json={"id": row["id"]}).json()["prediction"]
                == app.bundle["offline"][i]
            )

    def test_invalid_signature(self):
        import tempfile
        from pathlib import Path
        import os

        with tempfile.TemporaryDirectory() as d, patch.dict(os.environ, TOKEN="test"):
            path = Path(d) / "untrusted.bin"
            path.write_bytes(b"x" * 50)
            with self.assertRaises(ValueError):
                app.load(path)
