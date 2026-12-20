"""Profile-to-vacancy matching engine (TF-IDF + structured rules).

The score expresses how similar a profile is to a vacancy on a 0-100 scale.
It is NOT the probability of being hired and must never be used to reject
applicants automatically. Components that do not apply to a vacancy (for
example, no education requirement) are excluded instead of penalising the
candidate, so a university degree is never implicitly required.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.api.schemas import ComponentScore, MatchResult, ProfileInput, VacancyInput
from app.domain import EDUCATION_LEVELS, EDUCATION_RANK, GREATER_BANJUL
from app.matching.skills import match_skill_lists

ENGINE_VERSION = "tfidf-rules-1.0.0"

WEIGHTS = {
    "skills": 0.40,
    "text": 0.20,
    "experience": 0.15,
    "education": 0.10,
    "location": 0.10,
    "category": 0.05,
}

# Short documents rarely exceed ~0.5 cosine similarity even when closely
# related, so similarity is rescaled: 0.5 or more counts as a full text match.
TEXT_SIMILARITY_CEILING = 0.5


@dataclass
class _Component:
    score: float
    applies: bool
    detail: str


def profile_document(p: ProfileInput) -> str:
    parts = [p.headline or "", p.summary or "", " ".join(p.skills), " ".join(p.experience_titles), " ".join(p.credentials)]
    return "\n".join(x for x in parts if x)


def vacancy_document(v: VacancyInput) -> str:
    parts = [v.title, v.title, v.category_name or "", " ".join(v.required_skills), " ".join(v.preferred_skills), v.description]
    return "\n".join(x for x in parts if x)


def text_similarities(profile: ProfileInput, vacancies: list[VacancyInput]) -> np.ndarray:
    """Cosine similarity between the profile and each vacancy in one TF-IDF space."""
    docs = [profile_document(profile)] + [vacancy_document(v) for v in vacancies]
    if not docs[0].strip():
        return np.zeros(len(vacancies))
    vectorizer = TfidfVectorizer(lowercase=True, stop_words="english", ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    try:
        matrix = vectorizer.fit_transform(docs)
    except ValueError:  # empty vocabulary (only stop words)
        return np.zeros(len(vacancies))
    return cosine_similarity(matrix[0], matrix[1:]).ravel()


def _skills(p: ProfileInput, v: VacancyInput) -> tuple[_Component, list[str], list[str]]:
    req_matched, req_missing = match_skill_lists(p.skills, v.required_skills)
    pref_matched, pref_missing = match_skill_lists(p.skills, v.preferred_skills)
    total = len(v.required_skills) + 0.5 * len(v.preferred_skills)
    if total == 0:
        return _Component(0, False, "The vacancy does not list specific skills"), [], []
    score = (len(req_matched) + 0.5 * len(pref_matched)) / total
    detail = f"{len(req_matched)} of {len(v.required_skills)} required skills"
    if v.preferred_skills:
        detail += f", {len(pref_matched)} of {len(v.preferred_skills)} preferred skills"
    return _Component(score, True, detail), req_matched + pref_matched, req_missing + pref_missing


def _experience(p: ProfileInput, v: VacancyInput) -> _Component:
    if v.min_experience_years <= 0:
        return _Component(1.0, True, "No minimum experience required")
    ratio = min(1.0, p.years_of_experience / v.min_experience_years)
    if ratio >= 1:
        return _Component(1.0, True, f"Meets the {v.min_experience_years:g}-year experience requirement")
    return _Component(ratio, True, f"{p.years_of_experience:g} of {v.min_experience_years:g} years of experience required")


def _education(p: ProfileInput, v: VacancyInput) -> _Component:
    if not v.education_requirement:
        return _Component(0, False, "No formal education requirement")
    label = v.education_requirement.replace("_", " ").lower()
    if not p.education_level:
        return _Component(0.5, True, f"Education level not provided (vacancy asks for {label})")
    have, need = EDUCATION_RANK[p.education_level], EDUCATION_RANK[v.education_requirement]
    if have >= need:
        return _Component(1.0, True, f"Meets the {label} education requirement")
    if v.education_requirement_mandatory:
        # Low component score, but never an automatic rejection.
        return _Component(0.0, True, f"Below the required {label} level")
    gap = (need - have) / max(1, len(EDUCATION_LEVELS) - 1)
    return _Component(max(0.3, 1 - 2 * gap), True, f"Below the preferred {label} level (preference only)")


def _location(p: ProfileInput, v: VacancyInput) -> _Component:
    if v.is_remote:
        return _Component(1.0, True, "Remote job")
    if not v.region:
        return _Component(0, False, "No location specified")
    region = v.region.replace("_", " ").title()
    if p.region == v.region:
        return _Component(1.0, True, f"You live in {region}")
    if v.region in p.preferred_regions:
        return _Component(0.9, True, f"{region} is one of your preferred locations")
    if p.region in GREATER_BANJUL and v.region in GREATER_BANJUL:
        return _Component(0.7, True, f"{region} is within the Greater Banjul Area")
    if p.willing_to_relocate:
        return _Component(0.6, True, f"In {region}; you are willing to relocate")
    if not p.region:
        return _Component(0.5, True, "Your region is not set")
    return _Component(0.2, True, f"Located in {region}, outside your area")


def _category(p: ProfileInput, v: VacancyInput) -> _Component:
    if not p.preferred_category_ids or not v.category_id:
        return _Component(0, False, "No category preference set")
    if v.category_id in p.preferred_category_ids:
        return _Component(1.0, True, f"{v.category_name or 'Category'} is one of your preferred categories")
    return _Component(0.3, True, "Outside your preferred job categories")


def _explain(components: dict[str, _Component], score: float, missing: list[str]) -> str:
    level = "Strong" if score >= 75 else "Good" if score >= 55 else "Partial" if score >= 35 else "Low"
    highlights = [c.detail for k, c in components.items() if c.applies and k != "text" and c.score >= 0.7][:3]
    gaps = [c.detail for k, c in components.items() if c.applies and k != "text" and c.score < 0.5][:2]
    text = f"{level} match ({score:.0f}/100)."
    if highlights:
        text += " Strengths: " + "; ".join(highlights) + "."
    if gaps:
        text += " Gaps: " + "; ".join(gaps) + "."
    if missing:
        text += " Skills to develop: " + ", ".join(missing[:5]) + "."
    return text


def calculate_matches(profile: ProfileInput, vacancies: list[VacancyInput]) -> list[MatchResult]:
    now = datetime.now(timezone.utc)
    sims = text_similarities(profile, vacancies)
    results: list[MatchResult] = []
    for vacancy, sim in zip(vacancies, sims):
        skills, matched, missing = _skills(profile, vacancy)
        text_score = float(min(1.0, sim / TEXT_SIMILARITY_CEILING))
        components = {
            "skills": skills,
            "text": _Component(text_score, True, f"Profile and job description similarity {sim:.2f} (TF-IDF cosine)"),
            "experience": _experience(profile, vacancy),
            "education": _education(profile, vacancy),
            "location": _location(profile, vacancy),
            "category": _category(profile, vacancy),
        }
        used = {k: WEIGHTS[k] for k, c in components.items() if c.applies}
        total_weight = sum(used.values())
        raw = sum(components[k].score * w for k, w in used.items()) / total_weight if total_weight else 0.0
        score = round(100 * raw, 1)
        results.append(
            MatchResult(
                vacancy_id=vacancy.id,
                score=score,
                matched_skills=matched,
                missing_skills=missing,
                explanation=_explain(components, score, missing),
                breakdown={
                    k: ComponentScore(score=round(c.score, 3), weight=round(used.get(k, 0.0) / total_weight, 3) if total_weight else 0.0, detail=c.detail)
                    for k, c in components.items()
                },
                calculated_at=now,
            )
        )
    return results
