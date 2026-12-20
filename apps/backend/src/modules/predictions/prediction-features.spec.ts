import { EducationLevel, Gender, Region } from '@prisma/client';
import { buildFeatures } from './prediction-features';

const base = {
  dateOfBirth: new Date('2000-06-15T00:00:00Z'),
  gender: Gender.FEMALE,
  region: Region.BRIKAMA,
  highestEducationLevel: EducationLevel.UPPER_SECONDARY,
};

describe('buildFeatures', () => {
  it('builds exactly the four demographic features (no outcome leakage)', () => {
    const { features, missing } = buildFeatures(base, new Date('2026-12-18T00:00:00Z'));
    expect(missing).toEqual([]);
    expect(features).toEqual({ age: 26, sex: 'FEMALE', region: 'BRIKAMA', education_level: 'UPPER_SECONDARY' });
    expect(Object.keys(features!).sort()).toEqual(['age', 'education_level', 'region', 'sex']);
  });

  it('computes age before and on the birthday', () => {
    expect(buildFeatures(base, new Date('2026-06-14T12:00:00Z')).features!.age).toBe(25);
    expect(buildFeatures(base, new Date('2026-06-15T00:00:00Z')).features!.age).toBe(26);
  });

  it('accepts "no formal education" as a valid answer', () => {
    const r = buildFeatures({ ...base, highestEducationLevel: EducationLevel.NONE });
    expect(r.features?.education_level).toBe('NONE');
  });

  it('reports every missing field', () => {
    const r = buildFeatures({ dateOfBirth: null, gender: Gender.PREFER_NOT_TO_SAY, region: null, highestEducationLevel: null });
    expect(r.features).toBeUndefined();
    expect(r.missing).toHaveLength(4);
  });
});
