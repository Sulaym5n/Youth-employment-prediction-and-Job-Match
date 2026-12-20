/** Contracts mirrored from apps/ml/app/api/schemas.py */

export interface MlProfileInput {
  id: string;
  headline?: string | null;
  summary?: string | null;
  skills: string[];
  education_level?: string | null;
  years_of_experience: number;
  experience_titles: string[];
  region?: string | null;
  preferred_regions: string[];
  preferred_category_ids: string[];
  willing_to_relocate: boolean;
  credentials: string[];
}

export interface MlVacancyInput {
  id: string;
  title: string;
  description: string;
  category_id?: string | null;
  category_name?: string | null;
  required_skills: string[];
  preferred_skills: string[];
  education_requirement?: string | null;
  education_requirement_mandatory: boolean;
  min_experience_years: number;
  region?: string | null;
  is_remote: boolean;
  job_type: string;
}

export interface MlMatchResult {
  vacancy_id: string;
  score: number;
  matched_skills: string[];
  missing_skills: string[];
  explanation: string;
  breakdown: Record<string, { score: number; weight: number; detail: string }>;
  calculated_at: string;
}

export interface MlMatchResponse {
  engine_version: string;
  results: MlMatchResult[];
}

export interface MlPredictionInput {
  age: number;
  sex: string;
  region: string;
  education_level: string;
  [key: string]: unknown;
}

export interface MlPredictionResponse {
  predicted_status: 'EMPLOYED' | 'UNEMPLOYED' | 'NOT_IN_LABOUR_FORCE';
  probabilities: Record<string, number>;
  model_name: string;
  model_version: string;
  features_used: Record<string, unknown>;
  disclaimer: string;
}
