"""Request/response contracts. Mirrored in apps/backend/src/integrations/ml/ml.types.ts."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.domain import EDUCATION_LEVELS, REGIONS

Region = Literal["BANJUL", "KANIFING", "BRIKAMA", "MANSAKONKO", "KEREWAN", "KUNTAUR", "JANJANBUREH", "BASSE"]
EducationLevel = Literal[
    "NONE", "NON_FORMAL", "MADRASSA", "PRIMARY", "LOWER_SECONDARY", "UPPER_SECONDARY",
    "VOCATIONAL", "DIPLOMA", "HIGHER_DIPLOMA", "BACHELORS", "MASTERS", "DOCTORATE",
]
assert set(Region.__args__) == set(REGIONS)  # type: ignore[attr-defined]
assert set(EducationLevel.__args__) == set(EDUCATION_LEVELS)  # type: ignore[attr-defined]


# ----------------------------------------------------------------- matching

class ProfileInput(BaseModel):
    id: str
    headline: str | None = None
    summary: str | None = None
    skills: list[str] = Field(default_factory=list, max_length=100)
    education_level: EducationLevel | None = None
    years_of_experience: float = Field(default=0, ge=0, le=80)
    experience_titles: list[str] = Field(default_factory=list, max_length=60)
    region: Region | None = None
    preferred_regions: list[Region] = Field(default_factory=list)
    preferred_category_ids: list[str] = Field(default_factory=list)
    willing_to_relocate: bool = False
    credentials: list[str] = Field(default_factory=list, max_length=60)


class VacancyInput(BaseModel):
    id: str
    title: str
    description: str = ""
    category_id: str | None = None
    category_name: str | None = None
    required_skills: list[str] = Field(default_factory=list, max_length=50)
    preferred_skills: list[str] = Field(default_factory=list, max_length=50)
    education_requirement: EducationLevel | None = None
    education_requirement_mandatory: bool = False
    min_experience_years: float = Field(default=0, ge=0, le=60)
    region: Region | None = None
    is_remote: bool = False
    job_type: str = "GENERAL"


class MatchRequest(BaseModel):
    profile: ProfileInput
    vacancies: list[VacancyInput] = Field(min_length=1, max_length=500)


class ComponentScore(BaseModel):
    score: float = Field(description="0..1 score for this component")
    weight: float = Field(description="Weight actually used (0 when the component does not apply)")
    detail: str


class MatchResult(BaseModel):
    vacancy_id: str
    score: float = Field(ge=0, le=100, description="Profile-to-vacancy similarity, 0-100. NOT a hiring probability.")
    matched_skills: list[str]
    missing_skills: list[str]
    explanation: str
    breakdown: dict[str, ComponentScore]
    calculated_at: datetime


class MatchResponse(BaseModel):
    engine_version: str
    results: list[MatchResult]


# --------------------------------------------------------------- prediction

class PredictionRequest(BaseModel):
    age: int = Field(ge=15, le=100)
    sex: Literal["MALE", "FEMALE"]
    region: Region
    education_level: EducationLevel

    @field_validator("sex", "region", "education_level", mode="before")
    @classmethod
    def upper(cls, v: object) -> object:
        return v.upper() if isinstance(v, str) else v


class PredictionResponse(BaseModel):
    predicted_status: Literal["EMPLOYED", "UNEMPLOYED", "NOT_IN_LABOUR_FORCE"]
    probabilities: dict[str, float]
    model_name: str
    model_version: str
    features_used: dict[str, object]
    disclaimer: str


class HealthResponse(BaseModel):
    status: str
    matching_engine_version: str
    prediction_model_loaded: bool
    prediction_model: dict | None = None
