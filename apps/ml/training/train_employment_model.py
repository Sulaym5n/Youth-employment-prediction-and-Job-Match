"""Train and evaluate the employment-status classifier on the 2018 Gambia LFS.

    python -m training.train_employment_model \
        --dataset datasets/LFS_Final.dta --mapping training/lfs_mapping.json

Steps: load -> clean -> feature engineering -> stratified train/test split ->
cross-validated hyper-parameter search for Logistic Regression, Decision Tree
and Random Forest (on the training split only) -> evaluation of every model on
the untouched test split -> serialisation of the best model (by macro F1) with
metadata and a model card. All reported numbers are computed here; nothing is
hard-coded.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from app.domain import EMPLOYMENT_STATUSES
from app.preprocessing.features import CATEGORICAL_FEATURES, NUMERIC_FEATURES
from app.preprocessing.lfs_dataset import build_training_frame, read_survey
from app.preprocessing.lfs_mapping import LfsMapping, load_mapping
from app.prediction.model_store import METADATA_FILE, MODEL_FILE

log = logging.getLogger("train")
RANDOM_STATE = 42


def preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        [
            ("num", StandardScaler(), NUMERIC_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL_FEATURES),
        ]
    )


def candidates() -> dict[str, tuple[object, dict]]:
    return {
        "logistic_regression": (
            LogisticRegression(max_iter=2000, class_weight="balanced"),
            {"clf__C": [0.1, 1.0, 10.0]},
        ),
        "decision_tree": (
            DecisionTreeClassifier(class_weight="balanced", random_state=RANDOM_STATE),
            {"clf__max_depth": [4, 6, 8, 12], "clf__min_samples_leaf": [20, 50, 100]},
        ),
        "random_forest": (
            RandomForestClassifier(n_estimators=300, class_weight="balanced_subsample", n_jobs=-1, random_state=RANDOM_STATE),
            {"clf__max_depth": [8, 12, None], "clf__min_samples_leaf": [10, 30]},
        ),
    }


def evaluate(model: Pipeline, X: pd.DataFrame, y: pd.Series, w: np.ndarray | None, labels: list[str]) -> dict:
    pred = model.predict(X)
    report = classification_report(y, pred, labels=labels, output_dict=True, zero_division=0, sample_weight=w)
    return {
        "accuracy": float(accuracy_score(y, pred, sample_weight=w)),
        "macro_f1": float(f1_score(y, pred, labels=labels, average="macro", zero_division=0, sample_weight=w)),
        "weighted_f1": float(f1_score(y, pred, labels=labels, average="weighted", zero_division=0, sample_weight=w)),
        "per_class": {c: {k: float(report[c][k]) for k in ("precision", "recall", "f1-score", "support")} for c in labels},
        "confusion_matrix": {"labels": labels, "matrix": confusion_matrix(y, pred, labels=labels).tolist()},
    }


def majority_baseline(y_train: pd.Series, y_test: pd.Series, labels: list[str]) -> dict:
    majority = y_train.value_counts().idxmax()
    pred = np.full(len(y_test), majority)
    return {
        "strategy": f"always predict {majority}",
        "accuracy": float(accuracy_score(y_test, pred)),
        "macro_f1": float(f1_score(y_test, pred, labels=labels, average="macro", zero_division=0)),
    }


def train(dataset: Path, mapping: LfsMapping, out_dir: Path, test_size: float = 0.2, cv_folds: int = 5) -> dict:
    columns = list(dict.fromkeys(mapping.feature_variables + [mapping.target.variable] + ([mapping.weight_variable] if mapping.weight_variable else [])))
    raw = read_survey(dataset, columns=columns)
    X, y, w, cleaning = build_training_frame(raw, mapping)
    labels = [c for c in EMPLOYMENT_STATUSES if c in set(y)]
    if len(labels) < 2:
        raise ValueError(f"Need at least two outcome classes after cleaning, got {labels}")
    log.info("Training rows: %s, classes: %s", len(X), cleaning["class_distribution"])

    # Split BEFORE any fitting so the test set never influences preprocessing or tuning.
    idx_train, idx_test = train_test_split(X.index, test_size=test_size, stratify=y, random_state=RANDOM_STATE)
    X_train, X_test, y_train, y_test = X.loc[idx_train], X.loc[idx_test], y.loc[idx_train], y.loc[idx_test]
    w_train = w.loc[idx_train].to_numpy() if w is not None else None
    w_test = w.loc[idx_test].to_numpy() if w is not None else None

    cv = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=RANDOM_STATE)
    results: dict[str, dict] = {}
    fitted: dict[str, Pipeline] = {}
    for name, (estimator, grid) in candidates().items():
        pipe = Pipeline([("prep", preprocessor()), ("clf", estimator)])
        search = GridSearchCV(pipe, grid, scoring="f1_macro", cv=cv, n_jobs=-1, refit=True)
        fit_params = {"clf__sample_weight": w_train} if w_train is not None else {}
        search.fit(X_train, y_train, **fit_params)
        fitted[name] = search.best_estimator_
        results[name] = {
            "best_params": {k.replace("clf__", ""): v for k, v in search.best_params_.items()},
            "cv_macro_f1": float(search.best_score_),
            "test": evaluate(search.best_estimator_, X_test, y_test, w_test, labels),
        }
        log.info("%s: CV macro-F1 %.3f, test macro-F1 %.3f", name, search.best_score_, results[name]["test"]["macro_f1"])

    # Model selection uses the cross-validation score (training data only), not the test score.
    best_name = max(results, key=lambda n: results[n]["cv_macro_f1"])
    best = fitted[best_name]
    version = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    metadata = {
        "model_name": best_name,
        "model_version": version,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "sklearn_version": sklearn.__version__,
        "dataset_file": dataset.name,
        "dataset_sha256": hashlib.sha256(dataset.read_bytes()).hexdigest(),
        "features": NUMERIC_FEATURES + CATEGORICAL_FEATURES,
        "survey_variables": {"age": mapping.age_variable, "sex": mapping.sex.variable, "region": mapping.region.variable, "education": mapping.education.variable, "target": mapping.target.variable, "weight": mapping.weight_variable},
        "platform_education_groups": mapping.platform_education_groups,
        "classes": [str(c) for c in best.classes_],
        "split": {"test_size": test_size, "stratified": True, "random_state": RANDOM_STATE, "train_rows": int(len(X_train)), "test_rows": int(len(X_test))},
        "cleaning": cleaning,
        "baseline": majority_baseline(y_train, y_test, labels),
        "comparison": results,
        "selection_metric": "cv_macro_f1",
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(best, out_dir / MODEL_FILE)
    (out_dir / METADATA_FILE).write_text(json.dumps(metadata, indent=2, default=str))
    (out_dir / "MODEL_CARD.md").write_text(model_card(metadata))
    log.info("Saved %s (%s) to %s", best_name, version, out_dir)
    return metadata


def model_card(m: dict) -> str:
    rows = "\n".join(
        f"| {n} | {r['cv_macro_f1']:.3f} | {r['test']['accuracy']:.3f} | {r['test']['macro_f1']:.3f} | `{r['best_params']}` |"
        for n, r in m["comparison"].items()
    )
    best = m["comparison"][m["model_name"]]["test"]
    per_class = "\n".join(
        f"| {c} | {v['precision']:.3f} | {v['recall']:.3f} | {v['f1-score']:.3f} | {v['support']:.0f} |" for c, v in best["per_class"].items()
    )
    cm = best["confusion_matrix"]
    cm_rows = "\n".join(f"| **{lbl}** | " + " | ".join(str(x) for x in row) + " |" for lbl, row in zip(cm["labels"], cm["matrix"]))
    return f"""# Model card: employment status classifier

*Generated automatically by `training/train_employment_model.py` on {m['trained_at']}.*

- Selected model: **{m['model_name']}** (version `{m['model_version']}`), chosen by cross-validated macro F1.
- Data: `{m['dataset_file']}` (sha256 `{m['dataset_sha256'][:16]}…`), rows used: {m['cleaning']['rows_used']:,}.
- Features: {', '.join(m['features'])} (survey variables: {m['survey_variables']}).
- Baseline ({m['baseline']['strategy']}): accuracy {m['baseline']['accuracy']:.3f}, macro F1 {m['baseline']['macro_f1']:.3f}.

## Model comparison (held-out test set, {m['split']['test_rows']:,} rows)

| Model | CV macro F1 | Test accuracy | Test macro F1 | Best params |
|---|---|---|---|---|
{rows}

## Selected model per class (test set)

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
{per_class}

## Confusion matrix (rows = actual, columns = predicted)

| | {' | '.join(cm['labels'])} |
|---|{'---|' * len(cm['labels'])}
{cm_rows}

## Intended use and limitations

- Provides context to job seekers about how people with similar demographics fared in the 2018 survey.
  It is **not** a forecast of an individual's future and must not be used for any decision about a person.
- Trained on 2018 data; the labour market has changed (e.g. COVID-19, migration, new sectors).
- Uses only age, sex, region and education. Skills, experience and motivation are not represented,
  so the model cannot reflect them.
- Unemployment in the survey is relatively rare compared with the other classes; check per-class recall above.
- Survey weights {'were' if m['survey_variables']['weight'] else 'were NOT'} used in training and evaluation.
"""


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset", type=Path, default=Path("datasets/LFS_Final.dta"))
    ap.add_argument("--mapping", type=Path, default=Path("training/lfs_mapping.json"))
    ap.add_argument("--out", type=Path, default=Path("app/models/artifacts"))
    ap.add_argument("--test-size", type=float, default=0.2)
    args = ap.parse_args()
    train(args.dataset, load_mapping(args.mapping), args.out, args.test_size)


if __name__ == "__main__":
    main()
