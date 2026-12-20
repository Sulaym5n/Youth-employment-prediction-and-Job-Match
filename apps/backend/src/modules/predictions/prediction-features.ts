import { EducationLevel, Gender, Region } from '@prisma/client';

/**
 * Builds the feature vector sent to the employment-status model.
 *
 * Only pre-determined demographic attributes that exist both in the job
 * seeker profile and in the Labour Force Survey are used. Anything that
 * describes current work (isCurrentlyWorking, current job, hours, income)
 * is part of the outcome and would leak the label, so it is never sent.
 */
export interface PredictionFeatures {
  age: number;
  sex: 'MALE' | 'FEMALE';
  region: Region;
  education_level: EducationLevel;
}

export interface FeatureSource {
  dateOfBirth: Date | null;
  gender: Gender | null;
  region: Region | null;
  highestEducationLevel: EducationLevel | null;
}

export function buildFeatures(p: FeatureSource, now = new Date()): { features?: PredictionFeatures; missing: string[] } {
  const missing: string[] = [];
  if (!p.dateOfBirth) missing.push('date of birth');
  if (!p.gender || p.gender === Gender.PREFER_NOT_TO_SAY) missing.push('gender (male/female, as recorded in the survey)');
  if (!p.region) missing.push('region (local government area)');
  if (!p.highestEducationLevel) missing.push('highest education level (choose "No formal education" if applicable)');
  if (missing.length) return { missing };

  const dob = p.dateOfBirth!;
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dob.getUTCMonth() || (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;

  return {
    missing,
    features: { age, sex: p.gender as 'MALE' | 'FEMALE', region: p.region!, education_level: p.highestEducationLevel! },
  };
}
