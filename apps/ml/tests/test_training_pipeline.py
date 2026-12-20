"""Exercises the training/serving code paths end to end.

Uses a SYNTHETIC Stata file generated in a temp directory. It only checks
that the pipeline runs and produces consistent artifacts; the metrics it
produces are meaningless and are never stored in the repository.
"""
import json

import numpy as np
import pandas as pd
import pytest

from app.api.schemas import PredictionRequest
from app.preprocessing.lfs_mapping import MappingError, load_mapping
from app.prediction.model_store import ModelStore
from app.prediction.service import predict
from training.train_employment_model import train

MAPPING = {
    "weight_variable": "wt",
    "population": {"min_age": 15, "max_age": None},
    "features": {
        "age": {"variable": "q_age"},
        "sex": {"variable": "q_sex", "codes": {"MALE": [1], "FEMALE": [2]}},
        "region": {"variable": "q_lga", "codes": {r: [i + 1] for i, r in enumerate(
            ["BANJUL", "KANIFING", "BRIKAMA", "MANSAKONKO", "KEREWAN", "KUNTAUR", "JANJANBUREH", "BASSE"])}},
        "education": {
            "variable": "q_edu",
            "codes": {"NO_FORMAL": [0], "PRIMARY": [1], "SECONDARY": [2], "TERTIARY": [3]},
            "platform_levels": {"NONE": "NO_FORMAL", "NON_FORMAL": "NO_FORMAL", "MADRASSA": "NO_FORMAL", "PRIMARY": "PRIMARY",
                                "LOWER_SECONDARY": "SECONDARY", "UPPER_SECONDARY": "SECONDARY", "VOCATIONAL": "SECONDARY",
                                "DIPLOMA": "TERTIARY", "HIGHER_DIPLOMA": "TERTIARY", "BACHELORS": "TERTIARY", "MASTERS": "TERTIARY",
                                "DOCTORATE": "TERTIARY"},
        },
    },
    "target": {"variable": "q_status", "codes": {"EMPLOYED": [1], "UNEMPLOYED": [2], "NOT_IN_LABOUR_FORCE": [3]}},
}


def synthetic_dta(path, n=1500, seed=0):
    rng = np.random.default_rng(seed)
    age = rng.integers(10, 70, n)
    status = np.where(age < 22, 3, np.where(rng.random(n) < 0.15, 2, 1))
    status[rng.random(n) < 0.05] = 99  # unmapped code -> missing label
    df = pd.DataFrame({"q_age": age, "q_sex": rng.integers(1, 3, n), "q_lga": rng.integers(1, 9, n),
                       "q_edu": rng.integers(0, 4, n), "q_status": status, "wt": rng.uniform(0.5, 2, n)})
    df.to_stata(path, write_index=False)


def test_mapping_with_placeholders_is_rejected(tmp_path):
    p = tmp_path / "m.json"
    p.write_text(json.dumps({**MAPPING, "target": {"variable": "TODO_x", "codes": {"EMPLOYED": [1]}}}))
    with pytest.raises(MappingError, match="incomplete"):
        load_mapping(p)


def test_target_cannot_be_feature(tmp_path):
    bad = json.loads(json.dumps(MAPPING))
    bad["target"]["variable"] = "q_age"
    p = tmp_path / "m.json"
    p.write_text(json.dumps(bad))
    with pytest.raises(MappingError, match="target"):
        load_mapping(p)


def test_train_save_load_predict(tmp_path):
    data = tmp_path / "synthetic.dta"
    synthetic_dta(data)
    mp = tmp_path / "mapping.json"
    mp.write_text(json.dumps(MAPPING))
    out = tmp_path / "artifacts"
    meta = train(data, load_mapping(mp), out, cv_folds=3)

    assert set(meta["comparison"]) == {"logistic_regression", "decision_tree", "random_forest"}
    for r in meta["comparison"].values():
        assert 0 <= r["test"]["accuracy"] <= 1
        assert len(r["test"]["confusion_matrix"]["matrix"]) == 3
    assert meta["cleaning"]["rows_out_of_age_scope"] > 0
    assert meta["cleaning"]["rows_missing_target"] > 0
    assert (out / "MODEL_CARD.md").exists()

    store = ModelStore(out)
    store.load()
    res = predict(store.model, PredictionRequest(age=35, sex="FEMALE", region="BASSE", education_level="MADRASSA"))
    assert res.predicted_status in {"EMPLOYED", "UNEMPLOYED", "NOT_IN_LABOUR_FORCE"}
    assert abs(sum(res.probabilities.values()) - 1) < 1e-3
    assert res.features_used["education_group"] == "NO_FORMAL"
