# Historical replay protocol

Use Python 3.12, the locked ml/requirements.txt and the project-local environment created by scripts/up native. On a Compose-only host install uv, run `uv venv --python 3.12 .local/venv` and `uv pip install --python .local/venv/bin/python -r ml/requirements.txt` from the repo root.

1. Run `scripts/data .local/Dataset` or put the nine unmodified v3 CSVs from the [official archive](https://researchdata.se/en/catalogue/dataset/2024-34) in any root under data/. Allow 1.65 GB for inputs plus at least 2 GB for training checkpoints, artifacts and working space. Use the original release files and a dedicated data directory. Attribution in THIRD_PARTY_NOTICES.md.
2. Run `scripts/train .local/Dataset` with the desired root. This checks file presence, operational CSV byte counts, dependencies and free space. It signs artifacts/replay.bin with the local secret. Do not import other people's pickles, keys or data bundles. Inspect docs/metrics.json for the input hashes and actual result. A regenerated secret requires retraining.
3. Restart ml with `docker compose restart ml` or restart native services. Verify the model ID at /lab/metadata. Fixture mode returns 503 on inference. Set FIXTURE_ONLY=1 to deliberately disable artifact loading.
4. Run `( . scripts/env && .local/venv/bin/python -m unittest discover -s ml )`. Use `scripts/verify-model` for the full signed artifact check. The API recomputes each replay locally and checks equality against offline decisions. The class-balanced replay sample is for inspection only. Metrics use all official test vehicles.

At bef9202 both `python main.py prepare-features` and `python main.py run --reuse-features` are present. Upstream trains several models, saves joblib artifacts and reports multiple test scores. TruckPulse uses its imported Python functions so the comparison CLI's test-based automatic model choice never runs. The first release fixed the family to logistic regression and selected the minimum-cost decoder. TP3 compares 16 ID-free validation policies. It reuses the TP2 forest for timing and adds a binary detector based on histogram shares and recent rates. Training reads verified aggregate reference results from `docs/upstream-benchmark.json` and `docs/metrics-v2.json`. The diagnostic proxy remains a five-class training-fitted z-score detector. See [model review](MODEL_REVIEW.md) for the validation protocol, operating point, and replay checks.

A snapshot includes the prefix through the selected readout. The target uses the distance to end of study for repaired training cases. Right-censored vehicles contribute only windows above 48 steps. Vehicle ID is an alignment key excluded by the estimator's column transformer. The UI exposes per-decision expected cost using model scores and the challenge matrix. This does not establish probability calibration, fault causality, a real diagnostic code, hours to failure or component identity.

## Reproduce the upstream CLI benchmark

Run from the repository root after setup and training with the nine v3 CSVs in `.local/Dataset`. Keep the existing signed feature checkpoint and its signing key for the parity check. Use the pinned, unmodified CLI in `vendor/mir`. These commands write separate reports, features and fitted models under `.local/cli-audit`. Allow at least 1 GB of additional free space and sufficient memory for fitting. The benchmark is independent of the deployed decision policy.

```bash
(
  set -eu
  . scripts/env
  export PATH="$PWD/.local/venv/bin:$PATH"
  export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
  export MPLCONFIGDIR="$PWD/.local/cli-audit/mpl"
  mkdir -p .local/cli-audit
  (
    cd vendor/mir
    out=../../.local/cli-audit
    python main.py prepare-features --help
    python main.py run --help
    python main.py prepare-features --dataset-root ../../.local/Dataset --output-dir "$out" --chunksize 10000 > "$out/prepare.log" 2>&1
    python main.py run --reuse-features --dataset-root ../../.local/Dataset --output-dir "$out" > "$out/run.log" 2>&1
  )
  FIXTURE_ONLY=1 python -m ml.verify_upstream
)
```

The verifier checks the committed aggregate benchmark by default. Use `python -m ml.verify_upstream --export` in the same environment to regenerate it from the verified reports. The verifier compares the signed feature tables in upstream CSV format, checks vehicle separation and verifies every validation and test row, confusion matrix and reported score. It reads the locally signed feature cache and never deserializes the CLI model exports. The CLI's own decoders can yield different scores from the validation-selected gate in Prediction Lab. TruckPulse keeps the deployment decision fixed throughout this independent reproduction.

| v3 split | Rows | Columns including label | Rebuilt feature CSV SHA-256 |
|---|---:|---:|---|
| Train | 31,850 | 435 | `24a5477aa976ca2050c1d92dcc9d1b2eb4431042a5e9f1f70540e0aca72a7326` |
| Validation | 5,046 | 435 | `fdf1984848c6bd0e5bdf9f22cbb9e57612004ea717bd8a23ff5b03b4eb0c5399` |
| Test | 5,045 | 435 | `90c6f91ada78d6df8b2c912b8567a62af98d926ac6fa66c4b4c9ff8ddec712a1` |

### Upstream benchmark, 28 December 2026

The upstream CLI evaluated its default decoders. Both CatBoost variants receive the full input frame, including vehicle ID. See [the original training loop](../vendor/mir/src/maintenance_prediction/modeling.py) and [TruckPulse's feature selection](../ml/train.py). TruckPulse removes the identifier and evaluates alternative decision policies on validation data. The CLI run is a reproduction check. These results do not change the locked model in Prediction Lab.

| Upstream model | Validation macro F1 | Validation false alarms / 4,910 | Test macro F1 | Test false alarms / 4,903 | Misses / 142 |
|---|---:|---:|---:|---:|---:|
| `reactive_baseline` | 0.005935 | 4,910 | 0.004701 | 4,903 | 0 |
| `logistic_regression` | 0.037296 | 4,579 | 0.029694 | 4,581 | 2 |
| `random_forest` | 0.007939 | 4,886 | 0.008976 | 4,851 | 0 |
| `catboost` | 0.204291 | 65 | 0.196653 | 26 | 140 |
| `catboost_two_stage` | 0.213655 | 207 | 0.213319 | 283 | 114 |

The previous TP2 random forest used a 0.65 validation gate. It yielded 61 false alarms and 135 missed failures on the test set. The CLI random forest uses expected-cost decoding. The [TP3 ensemble](MODEL_REVIEW.md) reduced the counts to 45 and 132. It detected just 10 of 142 failures. An alert is any prediction in classes 1–4. A miss is an actual class 1–4 case predicted as class 0.
