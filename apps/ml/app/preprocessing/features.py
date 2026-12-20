"""Feature engineering shared by training and serving (prevents train/serve skew).

Features are limited to pre-determined demographics that exist both in the
survey and in a job seeker's profile: age, sex, region (LGA) and education.
Variables describing the respondent's work, job search, hours or income are
part of the outcome definition and are deliberately excluded (label leakage).
"""
from __future__ import annotations

import numpy as np
import pandas as pd

CATEGORICAL_FEATURES = ["sex", "region", "education_group", "age_band"]
NUMERIC_FEATURES = ["age"]
MODEL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

AGE_BANDS = [(15, 19), (20, 24), (25, 29), (30, 34), (35, 44), (45, 54), (55, 64), (65, 200)]


def age_band(age: float) -> str:
    if age is None or (isinstance(age, float) and np.isnan(age)):
        return "UNKNOWN"
    for lo, hi in AGE_BANDS:
        if lo <= age <= hi:
            return f"{lo}-{hi}" if hi < 200 else f"{lo}+"
    return "UNKNOWN"


def add_derived(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["age_band"] = out["age"].map(age_band)
    return out[MODEL_FEATURES]


def serving_frame(age: int, sex: str, region: str, education_group: str) -> pd.DataFrame:
    return add_derived(pd.DataFrame([{"age": float(age), "sex": sex, "region": region, "education_group": education_group}]))
