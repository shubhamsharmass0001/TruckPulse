"""Install only the pinned historical payload, signed for this workspace."""

import hashlib
import hmac
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.request

REPO = "shubhamsharmass0001/TruckPulse-Model"
SHA256 = "9c6cbdf16d6dafbd0b6b4751e42168633b797b746bb3183580e46283f856c938"
DEST = Path("artifacts/replay.bin")


def download():
    return subprocess.check_output(
        ["gh", "release", "download", "tp3", "-R", REPO, "-p", "tp3.joblib", "-O", "-"]
    )


def install(path, key, fetch=download):
    if path.exists():
        data = path.read_bytes()
        body = data[32:]
        if not hmac.compare_digest(data[:32], hmac.digest(key, body, "sha256")):
            raise ValueError(
                "Signature mismatch. Preserve the existing model and matching .env."
            )
        if hashlib.sha256(body).hexdigest() != SHA256:
            raise ValueError("A different model exists. Use a fresh workspace for TP3.")
        print("Cached TP3 signature and digest verified")
        return
    try:
        body = fetch()
    except subprocess.CalledProcessError:
        raise SystemExit(
            f"Approve read access to {REPO} when creating the Codespace. "
            "Run scripts/up separately for the labelled fixture demo."
        )
    if hashlib.sha256(body).hexdigest() != SHA256:
        raise ValueError("Unexpected model digest. Download rejected before loading.")
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(hmac.digest(key, body, "sha256"))
        tmp.write(body)
    try:
        os.link(tmp.name, path)
    finally:
        Path(tmp.name).unlink()
    print("Verified and signed TP3 with this workspace's key")


def read_api(endpoint, data=None):
    request = urllib.request.Request(
        "http://127.0.0.1:5173/lab/" + endpoint,
        data=json.dumps(data).encode() if data else None,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def verify():
    report = read_api("metadata")
    expected = json.loads(Path("docs/metrics.json").read_text())
    if report["mode"] != "Historical · trained" or any(
        report.get(k) != expected[k] for k in ("model", "metrics", "source")
    ):
        raise ValueError(
            "Trained TP3 is unavailable or differs from the verified report."
        )
    if not report["replay"]:
        raise ValueError("Missing historical cases")
    for row in report["replay"]:
        result = read_api("predict", {"id": row["id"]})
        if result.get("prediction") not in range(5):
            raise ValueError("Invalid historical prediction")
    print("PASS", report["model"], len(report["replay"]), "historical predictions")


if __name__ == "__main__":
    if sys.argv[1:] == ["install"]:
        install(DEST, os.environ["TOKEN"].encode())
    elif sys.argv[1:] == ["install-stdin"]:
        install(DEST, os.environ["TOKEN"].encode(), sys.stdin.buffer.read)
    elif sys.argv[1:] == ["verify"]:
        verify()
    else:
        raise SystemExit("Use install, install-stdin or verify")
