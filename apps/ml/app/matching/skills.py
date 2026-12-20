"""Skill normalisation and comparison.

Skills arrive as free text typed by job seekers and employers, so the same
skill can be written many ways ("MS Excel", "excel", "Microsoft Excel").
"""
import re

# Canonical forms for common variants. Keep keys lower-case.
SYNONYMS: dict[str, str] = {
    "excel": "microsoft excel",
    "ms excel": "microsoft excel",
    "word": "microsoft word",
    "ms word": "microsoft word",
    "ms office": "microsoft office",
    "js": "javascript",
    "ts": "typescript",
    "node": "node.js",
    "nodejs": "node.js",
    "reactjs": "react",
    "react.js": "react",
    "postgres": "postgresql",
    "solar installation": "solar pv installation",
    "solar panel installation": "solar pv installation",
    "electrical wiring": "electrical installation",
    "house wiring": "electrical installation",
    "driving licence": "driving",
    "driving license": "driving",
    "mechanic": "auto mechanics",
    "car mechanics": "auto mechanics",
    "sewing": "tailoring",
    "book keeping": "bookkeeping",
    "customer care": "customer service",
    "computer literacy": "computer skills",
    "ict": "computer skills",
}

_PUNCT = re.compile(r"[^\w\s.+#]")
_SPACE = re.compile(r"\s+")


def normalize_skill(raw: str) -> str:
    s = _SPACE.sub(" ", _PUNCT.sub(" ", raw.lower())).strip()
    return SYNONYMS.get(s, s)


def _tokens(s: str) -> set[str]:
    return {t for t in re.split(r"[\s.]+", s) if t and len(t) > 1}


def skills_match(candidate: str, required: str) -> bool:
    """True when two normalised skills refer to the same thing.

    Exact/synonym match, or one phrase contained in the other at word level
    ("solar pv installation" ~ "pv installation"), or high token overlap.
    """
    if candidate == required:
        return True
    ct, rt = _tokens(candidate), _tokens(required)
    if not ct or not rt:
        return False
    if rt <= ct or ct <= rt:
        # avoid matching a single generic word like "management" to everything
        return min(len(ct), len(rt)) >= 2 or len(rt) == len(ct) == 1
    jaccard = len(ct & rt) / len(ct | rt)
    return jaccard >= 0.6


def match_skill_lists(candidate_skills: list[str], wanted: list[str]) -> tuple[list[str], list[str]]:
    """Returns (matched, missing) using the employer's original wording."""
    cand = [normalize_skill(s) for s in candidate_skills if s.strip()]
    matched, missing = [], []
    for original in wanted:
        n = normalize_skill(original)
        if any(skills_match(c, n) for c in cand):
            matched.append(original)
        else:
            missing.append(original)
    return matched, missing
