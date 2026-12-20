"""Loading and cleaning of the Labour Force Survey microdata."""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from app.preprocessing.features import add_derived
from app.preprocessing.lfs_mapping import LfsMapping


def read_survey(path: Path, columns: list[str] | None = None) -> pd.DataFrame:
    """Reads the .dta file with raw numeric codes (value labels are applied via the mapping)."""
    if not path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {path}. The LFS microdata is distributed by the Gambia Bureau of Statistics "
            "and is not included in the repository."
        )
    if path.suffix.lower() == ".dta":
        return pd.read_stata(path, columns=columns, convert_categoricals=False)
    if path.suffix.lower() == ".csv":
        return pd.read_csv(path, usecols=columns)
    raise ValueError(f"Unsupported dataset format: {path.suffix}")


def build_training_frame(raw: pd.DataFrame, m: LfsMapping) -> tuple[pd.DataFrame, pd.Series, pd.Series | None, dict]:
    """Applies the mapping, restricts to the working-age population and drops unusable rows.

    Returns (X, y, sample_weight, cleaning_report).
    """
    report: dict[str, int | dict] = {"rows_raw": int(len(raw))}
    df = pd.DataFrame(index=raw.index)
    df["age"] = pd.to_numeric(raw[m.age_variable], errors="coerce")
    df["sex"] = raw[m.sex.variable].map(m.sex.lookup())
    df["region"] = raw[m.region.variable].map(m.region.lookup())
    df["education_group"] = raw[m.education.variable].map(m.education.lookup())
    target = raw[m.target.variable].map(m.target.lookup())
    weight = pd.to_numeric(raw[m.weight_variable], errors="coerce") if m.weight_variable else None

    in_scope = df["age"] >= m.min_age
    if m.max_age is not None:
        in_scope &= df["age"] <= m.max_age
    report["rows_out_of_age_scope"] = int((~in_scope).sum())

    # Rows without a label cannot be used for supervised learning.
    has_label = target.notna()
    report["rows_missing_target"] = int((in_scope & ~has_label).sum())
    keep = in_scope & has_label
    if weight is not None:
        bad_w = weight.isna() | (weight <= 0)
        report["rows_invalid_weight"] = int((keep & bad_w).sum())
        keep &= ~bad_w

    df, target = df[keep], target[keep]
    report["missing_feature_values"] = {c: int(df[c].isna().sum()) for c in df.columns}
    # Missing categorical features are kept as an explicit "UNKNOWN" level;
    # numeric age cannot be imputed sensibly and such rows are dropped.
    no_age = df["age"].isna()
    report["rows_missing_age"] = int(no_age.sum())
    df, target = df[~no_age], target[~no_age]
    for c in ("sex", "region", "education_group"):
        df[c] = df[c].fillna("UNKNOWN")

    before = len(df)
    report["rows_used"] = int(len(df))
    report["class_distribution"] = {k: int(v) for k, v in target.value_counts().items()}
    report["rows_dropped_total"] = int(len(raw) - before)
    w = weight[df.index] if weight is not None else None
    return add_derived(df), target.astype(str), (w.astype(float) if w is not None else None), report


def to_numpy_weight(w: pd.Series | None) -> np.ndarray | None:
    return None if w is None else w.to_numpy(dtype=float)
