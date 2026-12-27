"""Local, signed training checkpoints scoped to input and implementation hashes."""

from io import BytesIO
from pathlib import Path
import hashlib
import joblib
from ml.app import sign
import hmac


def fingerprint(root):
    files = sorted((root / "data").glob("*.csv"))
    hashes = {
        p.name: hashlib.file_digest(p.open("rb"), "sha256").hexdigest() for p in files
    }
    return hashes


def checkpoint(name, key, build):
    path = Path("artifacts/checkpoints") / (name + ".bin")
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        data = path.read_bytes()
        if hmac.compare_digest(data[:32], sign(data[32:])):
            tag, value = joblib.load(BytesIO(data[32:]))
            if tag == key:
                print("Reusing", name, flush=True)
                return value
    print("Building", name, flush=True)
    value = build()
    buf = BytesIO()
    joblib.dump((key, value), buf, compress=1)
    blob = buf.getvalue()
    path.with_suffix(".tmp").write_bytes(sign(blob) + blob)
    path.with_suffix(".tmp").replace(path)
    return value


def features(root):
    from maintenance_prediction.features import build_feature_tables

    key = (fingerprint(root), "bef9202-v3")
    return key, checkpoint(
        "features", key, lambda: build_feature_tables(root, chunksize=10000)
    )
