import hashlib
import hmac
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from scripts import cloud_model


class CloudTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.model = Path(directory.name) / "artifacts/replay.bin"
        digest = patch.object(cloud_model, "SHA256", hashlib.sha256(b"tp3").hexdigest())
        digest.start()
        self.addCleanup(digest.stop)

    def test_sign_and_reuse(self):
        download = Mock(return_value=b"tp3")
        for _ in range(2):
            cloud_model.install(self.model, b"new", download)
        download.assert_called_once()
        self.assertEqual(
            self.model.read_bytes(), hmac.digest(b"new", b"tp3", "sha256") + b"tp3"
        )
        self.assertEqual(self.model.stat().st_mode & 0o077, 0)

    def test_digest_before_install(self):
        with self.assertRaises(ValueError):
            cloud_model.install(self.model, b"new", lambda: b"not-tp3")
        self.assertFalse(self.model.exists())

    def test_no_overwrite(self):
        cloud_model.install(self.model, b"old", lambda: b"tp3")
        old = self.model.read_bytes()
        with self.assertRaises(ValueError):
            cloud_model.install(self.model, b"new", lambda: b"tp3")
        self.assertEqual(self.model.read_bytes(), old)

    def test_fixture_rejected(self):
        with patch.object(
            cloud_model, "read_api", return_value={"mode": "Fixture only"}
        ):
            with self.assertRaises(ValueError):
                cloud_model.verify()
