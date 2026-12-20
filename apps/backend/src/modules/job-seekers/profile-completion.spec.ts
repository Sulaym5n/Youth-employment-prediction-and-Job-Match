import { EducationLevel } from '@prisma/client';
import { CompletionInput, computeCompletion } from './profile-completion';

const empty: CompletionInput = {
  dateOfBirth: null,
  gender: null,
  region: null,
  phone: null,
  headline: null,
  summary: null,
  highestEducationLevel: null,
  educationCount: 0,
  skillCount: 0,
  experienceCount: 0,
  certificationCount: 0,
  yearsOfExperience: 0,
  hasCv: false,
  preferredCategoryCount: 0,
  preferredRegionCount: 0,
};

describe('computeCompletion', () => {
  it('is 0% for an empty profile and lists every section', () => {
    const r = computeCompletion(empty);
    expect(r.percentage).toBe(0);
    expect(r.missing).toHaveLength(7);
  });

  it('reaches 100% without any formal education or degree', () => {
    const r = computeCompletion({
      ...empty,
      dateOfBirth: new Date('1995-01-01'),
      gender: 'MALE',
      region: 'BASSE',
      phone: '+2207000000',
      headline: 'Experienced mechanic',
      highestEducationLevel: EducationLevel.NONE,
      skillCount: 4,
      yearsOfExperience: 6,
      hasCv: true,
      preferredRegionCount: 1,
    });
    expect(r).toEqual({ percentage: 100, missing: [] });
  });

  it('gives partial credit for fewer than 3 skills', () => {
    expect(computeCompletion({ ...empty, skillCount: 1 }).percentage).toBe(7);
    expect(computeCompletion({ ...empty, skillCount: 2 }).percentage).toBe(13);
  });
});
