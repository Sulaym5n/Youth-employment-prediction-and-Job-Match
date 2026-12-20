from app.api.schemas import ProfileInput, VacancyInput
from app.matching.engine import calculate_matches
from app.matching.skills import match_skill_lists, normalize_skill


def profile(**kw):
    base = dict(id="p1", skills=["Electrical installation", "Solar PV installation", "Customer service"], years_of_experience=3,
                region="BRIKAMA", headline="Electrician and solar technician", experience_titles=["Electrician at Kombo Electrics"])
    base.update(kw)
    return ProfileInput(**base)


def vacancy(**kw):
    base = dict(id="v1", title="Solar Technician", description="Install and maintain solar PV systems for homes in Brikama.",
                required_skills=["Solar installation", "Electrical wiring"], preferred_skills=["Driving"], region="BRIKAMA",
                min_experience_years=2)
    base.update(kw)
    return VacancyInput(**base)


def test_skill_synonyms_and_containment():
    assert normalize_skill("MS Excel") == "microsoft excel"
    matched, missing = match_skill_lists(["Solar PV installation", "house wiring"], ["Solar installation", "Electrical wiring", "Welding"])
    assert matched == ["Solar installation", "Electrical wiring"]
    assert missing == ["Welding"]


def test_good_match_scores_high_and_explains():
    [r] = calculate_matches(profile(), [vacancy()])
    assert r.score >= 70
    assert "Solar installation" in r.matched_skills
    assert r.missing_skills == ["Driving"]
    assert "match" in r.explanation.lower()
    assert 0 <= r.score <= 100


def test_unrelated_job_scores_lower():
    good, bad = calculate_matches(profile(), [vacancy(), vacancy(id="v2", title="Accountant", description="Prepare financial statements and audits.",
                                                                 required_skills=["Accounting", "Microsoft Excel"], preferred_skills=[], region="BASSE")])
    assert bad.score < good.score
    assert bad.missing_skills == ["Accounting", "Microsoft Excel"]


def test_no_education_requirement_is_not_penalised():
    [with_none] = calculate_matches(profile(education_level="NONE"), [vacancy()])
    [with_degree] = calculate_matches(profile(education_level="BACHELORS"), [vacancy()])
    assert with_none.score == with_degree.score
    assert with_none.breakdown["education"].weight == 0


def test_mandatory_education_lowers_but_never_rejects():
    v = vacancy(education_requirement="DIPLOMA", education_requirement_mandatory=True)
    [low] = calculate_matches(profile(education_level="PRIMARY"), [v])
    [ok] = calculate_matches(profile(education_level="DIPLOMA"), [v])
    assert low.breakdown["education"].score == 0
    assert low.score < ok.score
    assert low.score > 0  # still ranked; the employer decides


def test_preferred_education_is_softer_than_mandatory():
    soft = vacancy(education_requirement="DIPLOMA", education_requirement_mandatory=False)
    hard = vacancy(education_requirement="DIPLOMA", education_requirement_mandatory=True)
    [s] = calculate_matches(profile(education_level="UPPER_SECONDARY"), [soft])
    [h] = calculate_matches(profile(education_level="UPPER_SECONDARY"), [hard])
    assert s.score > h.score


def test_remote_and_location():
    [remote] = calculate_matches(profile(region="BASSE"), [vacancy(is_remote=True)])
    [far] = calculate_matches(profile(region="BASSE"), [vacancy()])
    assert remote.breakdown["location"].score == 1.0
    assert far.breakdown["location"].score < 0.5


def test_empty_profile_does_not_crash():
    [r] = calculate_matches(ProfileInput(id="empty"), [vacancy(required_skills=[], preferred_skills=[])])
    assert 0 <= r.score <= 100
