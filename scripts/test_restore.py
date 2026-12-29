import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from scripts.restore_backup import restore


class BackupTest(unittest.TestCase):
    def test_authenticate_before_extracting(self):
        key = AESGCM.generate_key(bit_length=256)
        cipher = AESGCM(key)
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder)
            secret = source / "key"
            secret.write_text(key.hex())
            dest = source / "snapshot"
            stream = BytesIO()
            with tarfile.open(fileobj=stream, mode="w:gz") as tar:
                info = tarfile.TarInfo(".env")
                info.size = 3
                tar.addfile(info, BytesIO(b"abc"))

            def save(name, data):
                nonce = os.urandom(12)
                raw = nonce + cipher.encrypt(nonce, data, name.encode())
                (source / name).write_bytes(raw)
                return [name, hashlib.sha256(raw).hexdigest(), len(raw)]

            data = stream.getvalue()
            parts = [save("part-0000.aes", data[:20]), save("part-0001.aes", data[20:])]
            save("index.aes", json.dumps({"parts": parts, "entries": 1}).encode())
            target = source / "part-0001.aes"
            valid = target.read_bytes()
            target.write_bytes(valid[:-1])
            with self.assertRaises(ValueError):
                restore(source, secret, dest)
            self.assertFalse(dest.exists())
            target.write_bytes(valid)
            restore(source, secret, dest)
            self.assertEqual((dest / ".env").read_bytes(), b"abc")
            with self.assertRaises(FileExistsError):
                restore(source, secret, dest)
