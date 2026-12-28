"""Closed historical replay. No browser-supplied features or model paths."""

from ml.schema import Historical, Output, Metadata

from pathlib import Path
from io import BytesIO
import hmac
import os
import sys

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "vendor/mir/src"), str(ROOT / "vendor/mir")]
FILE = ROOT / "artifacts/replay.bin"
CLASSES = [">48", "(24, 48]", "(12, 24]", "(6, 12]", "[0, 6]"]
app = FastAPI()


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^(SCANIA|FIXTURE)-[0-9]+$")


def infer(bundle, i):
    from ml.decision import GATE, gate, predict, probabilities

    x = bundle["x"].iloc[[i]]
    if (
        list(x.columns) != bundle["columns"]
        or x.dtypes.astype(str).tolist() != bundle["types"]
    ):
        raise ValueError("incompatible features")
    model = bundle["model"]
    extra = {}
    if "previous" in bundle:
        matrix, components = model.evaluate(x)
        extra["previous"] = bundle["previous"][i]
        extra["detector_scores"] = {
            name: float(components[name][0])
            for name in ("share_forest", "share_extra", "rate_boost")
        }
    else:
        matrix = probabilities(model, x)
    scores = matrix[0]
    if bundle["decode"] == GATE:
        value = int(gate(matrix, bundle["threshold"])[0])
    else:
        value = int(predict(model, x, bundle["decode"])[0])
    if value != bundle["offline"][i]:
        raise ValueError("parity mismatch")
    import numpy as np
    from maintenance_prediction.modeling import CHALLENGE_COST_MATRIX

    costs = scores @ np.asarray(
        [[CHALLENGE_COST_MATRIX[int(c)][j] for j in range(5)] for c in model.classes_]
    )
    return dict(
        **extra,
        fault_score=float(1 - scores[0]),
        costs=costs.round(3).tolist(),
        proxy_evidence=bundle["reasons"][i],
        prediction=value,
        actual=bundle["actual"][i],
        baseline=bundle["baseline"][i],
    )


def sign(blob):
    return hmac.digest(os.environ["TOKEN"].encode(), blob, "sha256")


def load(path=FILE):
    if not path.is_file():
        return None
    import joblib

    content = path.read_bytes()
    if not hmac.compare_digest(content[:32], sign(content[32:])):
        raise ValueError("untrusted artifact")
    bundle = joblib.load(BytesIO(content[32:]))
    for i in range(len(bundle["x"])):
        infer(bundle, i)
    return bundle


try:
    bundle = None if os.getenv("FIXTURE_ONLY") else load()
except Exception as error:
    print("Artifact validation failed:", type(error).__name__, flush=True)
    bundle = None


@app.get("/health")
def health():
    return {"mode": "Historical · trained" if bundle else "Fixture only"}


@app.get("/metadata", response_model=Metadata, response_model_exclude_none=True)
def metadata():
    if bundle:
        return {**health(), **bundle["report"]}
    return {
        **health(),
        "classes": CLASSES,
        "source": "Synthetic interface fixture",
        "replay": [dict(id=f"FIXTURE-{i}", step=10 * i) for i in range(1, 4)],
    }


@app.get("/replay", response_model=list[Historical])
def replay():
    return metadata()["replay"]


@app.post("/predict", response_model=Output)
def predict(request: Request):
    if bundle is None:
        raise HTTPException(503, "No verified model")
    for i, row in enumerate(replay()):
        if request.id == row["id"]:
            return infer(bundle, i)
    raise HTTPException(404, "Unknown historical record")
