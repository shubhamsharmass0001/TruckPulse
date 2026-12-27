"""Fit each upstream family once and checkpoint independently."""

from pathlib import Path
import sys
from ml.cache import checkpoint, features
from maintenance_prediction import modeling as m


def fit(name, key, x, y, v, vy):
    def build():
        config = m.build_models(*m.infer_feature_groups(x))[name]
        model = config.estimator
        kwargs = {}
        if config.use_validation_for_fit:
            kwargs = dict(
                eval_set=(v, vy),
                use_best_model=True,
                early_stopping_rounds=100,
                verbose=False,
            )
        if name == "random_forest":
            model.set_params(model__n_jobs=2)
        return model.fit(x, y, **kwargs)

    return checkpoint(name, (key, "no-id-v1"), build)


def split(table):
    x, y = m.split_features_and_target(table)
    return x.drop(columns="vehicle_id"), y


if __name__ == "__main__":
    key, tables = features(Path(sys.argv[1]))
    x, y = split(tables["train"])
    v, vy = split(tables["validation"])
    for name in sys.argv[2:]:
        fit(name, key, x, y, v[x.columns], vy)
        print(name, "saved")
