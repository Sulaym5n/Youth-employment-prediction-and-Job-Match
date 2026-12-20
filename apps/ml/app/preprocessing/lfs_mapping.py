"""Mapping between Gambia LFS 2018 survey variables and model features.

The variable names and value codes of LFS_Final.dta must be taken from the
dataset itself (see training/explore_lfs.py), its codebook and questionnaire.
Nothing here guesses them: the mapping file starts with TODO placeholders,
and training refuses to run until every placeholder has been replaced.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.domain import EDUCATION_LEVELS, EMPLOYMENT_STATUSES, REGIONS

PLACEHOLDER = "TODO"


class MappingError(ValueError):
    pass


@dataclass(frozen=True)
class CodedVariable:
    variable: str
    codes: dict[str, list[int]]  # category label -> survey codes

    def lookup(self) -> dict[int, str]:
        out: dict[int, str] = {}
        for label, codes in self.codes.items():
            for c in codes:
                if c in out:
                    raise MappingError(f"{self.variable}: code {c} is mapped to both {out[c]} and {label}")
                out[int(c)] = label
        return out


@dataclass(frozen=True)
class LfsMapping:
    age_variable: str
    sex: CodedVariable
    region: CodedVariable
    education: CodedVariable
    # Platform education level -> education group used by the model.
    platform_education_groups: dict[str, str]
    target: CodedVariable
    weight_variable: str | None
    min_age: int
    max_age: int | None

    @property
    def feature_variables(self) -> list[str]:
        return [self.age_variable, self.sex.variable, self.region.variable, self.education.variable]


def _coded(raw: dict, name: str) -> CodedVariable:
    if not isinstance(raw, dict) or "variable" not in raw or "codes" not in raw:
        raise MappingError(f"'{name}' must have 'variable' and 'codes'")
    return CodedVariable(variable=str(raw["variable"]), codes={k: [int(c) for c in v] for k, v in raw["codes"].items()})


def _find_placeholders(node: object, path: str = "") -> list[str]:
    found: list[str] = []
    if isinstance(node, str) and PLACEHOLDER in node:
        found.append(path or "<root>")
    elif isinstance(node, dict):
        for k, v in node.items():
            if not str(k).startswith("_"):
                found += _find_placeholders(v, f"{path}.{k}" if path else str(k))
    elif isinstance(node, list):
        for i, v in enumerate(node):
            found += _find_placeholders(v, f"{path}[{i}]")
    return found


def load_mapping(path: Path) -> LfsMapping:
    if not path.exists():
        raise MappingError(f"Mapping file not found: {path}. Copy training/lfs_mapping.example.json and complete it.")
    raw = json.loads(path.read_text())
    todo = _find_placeholders(raw)
    if todo:
        raise MappingError(
            "The LFS variable mapping is incomplete. Inspect the dataset with training/explore_lfs.py and the "
            f"official codebook, then fill in: {', '.join(todo)}"
        )
    f = raw["features"]
    mapping = LfsMapping(
        age_variable=str(f["age"]["variable"]),
        sex=_coded(f["sex"], "sex"),
        region=_coded(f["region"], "region"),
        education=_coded(f["education"], "education"),
        platform_education_groups=dict(f["education"]["platform_levels"]),
        target=_coded(raw["target"], "target"),
        weight_variable=raw.get("weight_variable") or None,
        min_age=int(raw.get("population", {}).get("min_age", 15)),
        max_age=raw.get("population", {}).get("max_age"),
    )
    _validate(mapping)
    return mapping


def _validate(m: LfsMapping) -> None:
    if set(m.sex.codes) != {"MALE", "FEMALE"}:
        raise MappingError("sex.codes must define exactly MALE and FEMALE")
    unknown_regions = set(m.region.codes) - set(REGIONS)
    if unknown_regions:
        raise MappingError(f"region.codes has labels that are not platform regions: {sorted(unknown_regions)}")
    if set(m.target.codes) - set(EMPLOYMENT_STATUSES):
        raise MappingError(f"target.codes labels must be among {EMPLOYMENT_STATUSES}")
    missing_levels = set(EDUCATION_LEVELS) - set(m.platform_education_groups)
    if missing_levels:
        raise MappingError(f"education.platform_levels must map every platform level; missing {sorted(missing_levels)}")
    groups = set(m.education.codes)
    bad = {g for g in m.platform_education_groups.values() if g not in groups}
    if bad:
        raise MappingError(f"education.platform_levels refers to undefined groups {sorted(bad)}")
    # Leakage guard: the label variable can never be a feature.
    if m.target.variable in m.feature_variables:
        raise MappingError("The target variable cannot also be used as a feature")
    for lookup in (m.sex, m.region, m.education, m.target):
        lookup.lookup()  # raises on duplicate codes
