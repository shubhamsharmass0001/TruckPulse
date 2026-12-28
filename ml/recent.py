"""Temporal features use only samples at or before the upstream snapshot."""

import numpy as np
import pandas as pd
from ml.cache import checkpoint
from maintenance_prediction.features import iter_vehicle_readouts

REVISION = "rates-v1"


def summarize(values, ticks, names, ends):
    # Work with the sensor resolution observed on each vehicle's prefix.
    # Bucket groups have a shared scale within that vehicle.
    groups = {}
    for j, name in enumerate(names):
        groups.setdefault(name.split("_")[0], []).append(j)
    # Express fractional group 459 readings in integer ticks before computing
    # the running GCD. Future changes in resolution must not affect a prefix.
    units = np.ones(len(names))
    for j, name in enumerate(names):
        if name.startswith("459_"):
            units[j] = 360000
    raw = np.rint(np.nan_to_num(values) * units).astype(np.int64)
    scales = np.ones_like(values)
    for ids in groups.values():
        common = np.gcd.accumulate(np.gcd.reduce(raw[:, ids], axis=1))
        scales[:, ids] = np.maximum(common[:, None], 1) / units[ids]
    parts = []
    last = values[ends]
    scale = scales[ends]
    parts.append(last / scale / np.maximum(ticks[ends, None], 0.2))
    for length in [1, 4]:
        start = np.maximum(0, ends - length)
        elapsed = ticks[ends] - ticks[start]
        parts.append((last - values[start]) / scale / np.maximum(elapsed[:, None], 0.2))
        parts.append(elapsed[:, None])
    return np.hstack(parts).astype("float32")


def extract(root, split, table):
    path = root / "data" / f"{split}_operational_readouts.csv"
    names = pd.read_csv(path, nrows=0).columns[2:].tolist()
    positions = {v: g for v, g in table.groupby("vehicle_id").indices.items()}
    cols = [f"rate_{n}" for n in names]
    for n in [1, 4]:
        cols.extend(f"recent{n}_{c}" for c in names)
        cols.append(f"step_gap_{n}")
    out = np.empty((len(table), len(cols)), dtype="float32")
    cutoff = table.last_time_step.to_numpy(dtype="float32")
    for vehicle, history in iter_vehicle_readouts(path, chunksize=20000):
        if vehicle not in positions:
            continue
        ids = positions.pop(vehicle)
        ticks = history.time_step.to_numpy()
        ends = np.searchsorted(ticks.astype("float32"), cutoff[ids])
        if not np.allclose(ticks[ends], cutoff[ids]):
            raise ValueError("Unmatched snapshot")
        out[ids] = summarize(history[names].to_numpy(), ticks, names, ends)
    if positions:
        raise ValueError("Missing vehicle history")
    return pd.DataFrame(out, index=table.index, columns=cols)


def rates(root, split, table, key):
    return checkpoint(
        "recent_" + split, (key, REVISION), lambda: extract(root, split, table)
    )
