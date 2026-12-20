import type {
  ApplicationStatus, CompanySize, CompanyStatus, CredentialType, EducationLevel, EmploymentType,
  Gender, InterviewMode, JobType, Region, SalaryPeriod, SkillProficiency, SkillType, VacancyStatus,
} from '@/types/api';

export const REGION_LABEL: Record<Region, string> = {
  BANJUL: 'Banjul',
  KANIFING: 'Kanifing',
  BRIKAMA: 'Brikama (West Coast)',
  MANSAKONKO: 'Mansakonko (Lower River)',
  KEREWAN: 'Kerewan (North Bank)',
  KUNTAUR: 'Kuntaur (Central River North)',
  JANJANBUREH: 'Janjanbureh (Central River South)',
  BASSE: 'Basse (Upper River)',
};

export const EDUCATION_LABEL: Record<EducationLevel, string> = {
  NONE: 'No formal education',
  NON_FORMAL: 'Non-formal / adult literacy',
  MADRASSA: 'Madrassa / Islamic education',
  PRIMARY: 'Primary (Grades 1–6)',
  LOWER_SECONDARY: 'Lower basic / junior secondary (Grade 9)',
  UPPER_SECONDARY: 'Senior secondary (WASSCE)',
  VOCATIONAL: 'Vocational / technical certificate',
  DIPLOMA: 'Diploma',
  HIGHER_DIPLOMA: 'Higher National Diploma',
  BACHELORS: "Bachelor's degree",
  MASTERS: "Master's degree",
  DOCTORATE: 'Doctorate',
};

export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  TEMPORARY: 'Temporary',
  INTERNSHIP: 'Internship',
  APPRENTICESHIP: 'Apprenticeship',
  VOLUNTEER: 'Volunteer',
  DAILY_WAGE: 'Daily wage',
  SELF_EMPLOYED: 'Self-employed',
};

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  TECHNICAL: 'Technical',
  NON_TECHNICAL: 'Non-technical',
  VOCATIONAL: 'Vocational',
  SKILLED_TRADE: 'Skilled trade',
  GENERAL: 'General',
  ENTRY_LEVEL: 'Entry level',
};

export const GENDER_LABEL: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female', PREFER_NOT_TO_SAY: 'Prefer not to say' };

export const SKILL_TYPE_LABEL: Record<SkillType, string> = {
  TECHNICAL: 'Technical',
  NON_TECHNICAL: 'Soft / non-technical',
  VOCATIONAL: 'Vocational / trade',
  LANGUAGE: 'Language',
};

export const PROFICIENCY_LABEL: Record<SkillProficiency, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

export const CREDENTIAL_LABEL: Record<CredentialType, string> = {
  CERTIFICATION: 'Certification',
  VOCATIONAL_TRAINING: 'Vocational training',
  APPRENTICESHIP: 'Apprenticeship',
  LICENSE: 'Licence',
};

export const SALARY_PERIOD_LABEL: Record<SalaryPeriod, string> = {
  HOURLY: 'per hour',
  DAILY: 'per day',
  WEEKLY: 'per week',
  MONTHLY: 'per month',
  YEARLY: 'per year',
};

export const COMPANY_SIZE_LABEL: Record<CompanySize, string> = {
  MICRO: 'Micro (1–9)',
  SMALL: 'Small (10–49)',
  MEDIUM: 'Medium (50–249)',
  LARGE: 'Large (250+)',
};

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW_SCHEDULED: 'Interview scheduled',
  ACCEPTED: 'Accepted',
  REJECTED: 'Not selected',
  WITHDRAWN: 'Withdrawn',
};

export const VACANCY_STATUS_LABEL: Record<VacancyStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CLOSED: 'Closed',
  REMOVED: 'Removed by moderator',
};

export const COMPANY_STATUS_LABEL: Record<CompanyStatus, string> = {
  PENDING: 'Pending approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

export const INTERVIEW_MODE_LABEL: Record<InterviewMode, string> = { IN_PERSON: 'In person', PHONE: 'Phone', VIDEO: 'Video call' };

export function options<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
