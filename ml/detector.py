"""Scale-independent fault detection followed by the existing forest timing model."""

import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier

from ml.cache import checkpoint
from ml.decision import GATE, gate, stats, ALARM_BUDGET

# Only multichannel counter groups. Neither the ID nor timestamps enter the detector.
GROUPS = ("167", "272", "291", "158", "459", "397")
REVISION = "shares-v1"


def shares(frame):
    pieces = []
    for group in GROUPS:
        values = frame.filter(regex=rf"^{group}_\d+_last$").astype("float64")
        if values.shape[1] < 2:
            raise ValueError("Missing histogram " + group)
        total = values.sum(axis=1)
        pieces.append(values.div(total.where(total > 0), axis=0).fillna(0))
    return pd.concat(pieces, axis=1)


def fit_detectors(key, x, y):
    def build():
        # Select the last eligible upstream prefix for each training vehicle.
        # The upstream snapshot builder already excludes ambiguous censored tails.
        final = ~x.vehicle_id.duplicated(keep="last")
        features = shares(x.loc[final])
        target = y.loc[final] > 0
        models = [
            RandomForestClassifier(
                n_estimators=100, min_samples_leaf=10, random_state=42, n_jobs=2
            ),
            ExtraTreesClassifier(
                n_estimators=120, min_samples_leaf=8, random_state=42, n_jobs=2
            ),
        ]
        for model in models:
            model.fit(features, target)
            model.n_jobs = 1
        return models

    return checkpoint("share_detectors", (key, REVISION), build)


def risk_scores(detectors, x):
    hist = shares(x)
    return np.array([model.predict_proba(hist)[:, 1] for model in detectors])


def combine(scores, risk):
    conditional = scores[:, 1:].copy()
    total = conditional.sum(axis=1)
    conditional[total == 0] = 0.25
    conditional /= conditional.sum(axis=1, keepdims=True)
    return np.column_stack((1 - risk, risk[:, None] * conditional))


def temporal_inputs(x, recent):
    if not x.index.equals(recent.index):
        raise ValueError("Snapshot alignment mismatch")
    return pd.concat([shares(x), recent], axis=1).fillna(0)


def fit_temporal(key, x, y, recent):
    from catboost import CatBoostClassifier
    from ml.recent import REVISION as rates_revision

    def build():
        final = ~x.vehicle_id.duplicated(keep="last")
        return CatBoostClassifier(
            iterations=100,
            depth=5,
            learning_rate=0.08,
            random_seed=42,
            verbose=False,
            thread_count=3,
            allow_writing_files=False,
        ).fit(temporal_inputs(x.loc[final], recent.loc[final]), y.loc[final] > 0)

    return checkpoint("rate_boost", (key, REVISION, rates_revision), build)


class ForestPolicy:
    classes_ = np.arange(5)

    def __init__(self, timing, detectors, temporal, name):
        self.timing = timing
        self.detectors = detectors
        self.temporal = temporal
        self.name = name

    def components(self, frame):
        risk = risk_scores(self.detectors, frame)
        raw = frame.loc[:, self.timing.feature_names_in_]
        recent = frame.drop(columns=self.timing.feature_names_in_)
        change = self.temporal.predict_proba(temporal_inputs(raw, recent))[:, 1]
        return dict(
            share_forest=risk[0],
            share_extra=risk[1],
            share_blend=risk.mean(axis=0),
            rate_boost=change,
            trend_blend=(change + risk.mean(axis=0)) / 2,
        )

    def evaluate(self, frame):
        parts = self.components(frame)
        timing = self.timing.predict_proba(frame.loc[:, self.timing.feature_names_in_])
        return combine(timing, parts[self.name]), parts

    def predict_proba(self, frame):
        return self.evaluate(frame)[0]


def cutoff(risk, y):
    # Smallest thousandth strictly above the first over-budget negative.
    negative = np.sort(risk[np.asarray(y) == 0])[::-1]
    boundary = negative[int(ALARM_BUDGET * len(negative))]
    return (int(boundary * 1000) + 1) / 1000


def compare_detectors(policy, x, y):
    scores = policy.timing.predict_proba(x.loc[:, policy.timing.feature_names_in_])
    rows = []
    for name, risk in policy.components(x).items():
        threshold = cutoff(risk, y)
        predicted = gate(combine(scores, risk), threshold)
        rows.append(
            dict(name=name, decode=GATE, threshold=threshold, **stats(y, predicted))
        )
    return rows
