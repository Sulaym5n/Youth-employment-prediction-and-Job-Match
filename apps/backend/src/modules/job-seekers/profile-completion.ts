import { EducationLevel } from '@prisma/client';

export interface CompletionInput {
  dateOfBirth: Date | null;
  gender: string | null;
  region: string | null;
  phone: string | null;
  headline: string | null;
  summary: string | null;
  highestEducationLevel: EducationLevel | null;
  educationCount: number;
  skillCount: number;
  experienceCount: number;
  certificationCount: number;
  yearsOfExperience: number;
  hasCv: boolean;
  preferredCategoryCount: number;
  preferredRegionCount: number;
}

export interface CompletionResult {
  percentage: number;
  missing: string[];
}

/**
 * Profile completeness. Formal education is NOT required: declaring
 * "no formal education" counts as a complete education section, and
 * informal work or training satisfies the experience section.
 */
export function computeCompletion(p: CompletionInput): CompletionResult {
  const sections: Array<[string, number, boolean]> = [
    ['Personal details (date of birth, gender, region, phone)', 20, !!(p.dateOfBirth && p.gender && p.region && p.phone)],
    ['Headline or summary', 10, !!(p.headline || p.summary)],
    ['Education level', 15, p.highestEducationLevel !== null || p.educationCount > 0],
    ['At least 3 skills', 20, p.skillCount >= 3],
    [
      'Work experience, training or certification',
      15,
      p.experienceCount > 0 || p.certificationCount > 0 || p.yearsOfExperience > 0,
    ],
    ['Upload a CV', 10, p.hasCv],
    ['Job preferences (categories or locations)', 10, p.preferredCategoryCount > 0 || p.preferredRegionCount > 0],
  ];
  let score = 0;
  const missing: string[] = [];
  for (const [label, weight, done] of sections) {
    if (done) score += weight;
    else missing.push(label);
  }
  // partial credit for skills
  if (p.skillCount > 0 && p.skillCount < 3) score += Math.round((20 * p.skillCount) / 3);
  return { percentage: Math.min(100, score), missing };
}
