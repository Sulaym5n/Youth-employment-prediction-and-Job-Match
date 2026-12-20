// Response envelope and domain types mirrored from the NestJS API.

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  [k: string]: unknown;
}
export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}
export interface ApiErrorBody {
  success: false;
  error: { statusCode: number; code: string; message: string; details?: string[] };
}

export type Role = 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
export type CompanyStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type Region = 'BANJUL' | 'KANIFING' | 'BRIKAMA' | 'MANSAKONKO' | 'KEREWAN' | 'KUNTAUR' | 'JANJANBUREH' | 'BASSE';
export type Gender = 'MALE' | 'FEMALE' | 'PREFER_NOT_TO_SAY';
export type EducationLevel =
  | 'NONE' | 'NON_FORMAL' | 'MADRASSA' | 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY'
  | 'VOCATIONAL' | 'DIPLOMA' | 'HIGHER_DIPLOMA' | 'BACHELORS' | 'MASTERS' | 'DOCTORATE';
export type EmploymentType =
  | 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'TEMPORARY' | 'INTERNSHIP' | 'APPRENTICESHIP' | 'VOLUNTEER' | 'DAILY_WAGE' | 'SELF_EMPLOYED';
export type JobType = 'TECHNICAL' | 'NON_TECHNICAL' | 'VOCATIONAL' | 'SKILLED_TRADE' | 'GENERAL' | 'ENTRY_LEVEL';
export type SkillType = 'TECHNICAL' | 'NON_TECHNICAL' | 'VOCATIONAL' | 'LANGUAGE';
export type SkillProficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type CredentialType = 'CERTIFICATION' | 'VOCATIONAL_TRAINING' | 'APPRENTICESHIP' | 'LICENSE';
export type VacancyStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'REMOVED';
export type ApplicationMethod = 'PLATFORM' | 'EXTERNAL';
export type SalaryPeriod = 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'INTERVIEW_SCHEDULED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
export type InterviewMode = 'IN_PERSON' | 'PHONE' | 'VIDEO';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
export type CompanySize = 'MICRO' | 'SMALL' | 'MEDIUM' | 'LARGE';
export type EmploymentPrediction = 'EMPLOYED' | 'UNEMPLOYED' | 'NOT_IN_LABOUR_FORCE';

export interface User {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  emailVerified: boolean;
  companyStatus?: CompanyStatus | null;
}

export interface Session {
  accessToken: string;
  user: User;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive?: boolean;
}

export interface Vacancy {
  id: string;
  title: string;
  description: string;
  responsibilities: string | null;
  region: Region | null;
  location: string | null;
  isRemote: boolean;
  employmentType: EmploymentType;
  jobType: JobType;
  mandatoryRequirements: string[];
  educationRequirement: EducationLevel | null;
  educationRequirementMandatory: boolean;
  minExperienceYears: number;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod;
  positions: number;
  applicationDeadline: string | null;
  applicationMethod: ApplicationMethod;
  externalApplicationUrl: string | null;
  status: VacancyStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: Category | null;
  company: { id: string; name: string; region: Region | null; industry: string | null; hasLogo: boolean };
  requiredSkills: string[];
  preferredSkills: string[];
  viewerState?: { hasApplied: boolean; applicationId: string | null; isSaved: boolean };
}

export interface EmployerVacancy extends Vacancy {
  moderationNote: string | null;
  viewCount: number;
  applicationCount: number;
  closedAt: string | null;
  categoryId?: string | null;
}

export interface MatchComponent {
  score: number;
  weight: number;
  detail: string;
}
export interface Match {
  vacancyId: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  breakdown: Record<string, MatchComponent>;
  engineVersion: string;
  calculatedAt: string;
}

export interface Education {
  id: string;
  level: EducationLevel;
  institution: string;
  qualification: string | null;
  fieldOfStudy: string | null;
  startYear: number | null;
  endYear: number | null;
  isCurrent: boolean;
  grade: string | null;
}
export interface Certification {
  id: string;
  type: CredentialType;
  name: string;
  issuingOrganization: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  credentialId: string | null;
  description: string | null;
}
export interface Experience {
  id: string;
  jobTitle: string;
  employerName: string | null;
  location: string | null;
  employmentType: EmploymentType | null;
  isInformal: boolean;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
}
export interface ProfileSkill {
  id: string;
  skillId: string;
  name: string;
  type: SkillType;
  proficiency: SkillProficiency;
  yearsOfExperience: number | null;
}
export interface CvFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  isDefault: boolean;
}

export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  headline: string | null;
  summary: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  region: Region | null;
  town: string | null;
  nationality: string | null;
  highestEducationLevel: EducationLevel | null;
  yearsOfExperience: number;
  isCurrentlyWorking: boolean;
  hasDisability: boolean | null;
  preferredRegions: Region[];
  preferredEmploymentTypes: EmploymentType[];
  willingToRelocate: boolean;
  expectedSalaryMin: number | null;
  defaultCvId: string | null;
  notifyNewVacancies: boolean;
  notifyApplicationUpdates: boolean;
  emailNotifications: boolean;
  educations: Education[];
  skills: ProfileSkill[];
  experiences: Experience[];
  certifications: Certification[];
  preferredCategories: Category[];
  cvs?: CvFile[];
  completion: { percentage: number; missing: string[] };
}

export interface ApplicationDocument {
  id: string;
  type: 'CV' | 'COVER_LETTER' | 'OTHER';
  createdAt: string;
  file: { originalName: string; mimeType: string; sizeBytes: number };
}
export interface StatusHistory {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string | null;
  createdAt: string;
}
export interface Interview {
  id: string;
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  location: string | null;
  meetingLink: string | null;
  status: InterviewStatus;
  notes: string | null;
}

export interface SeekerApplicationSummary {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  submittedAt: string;
  updatedAt: string;
  matchScore: number | null;
  nextInterview: { scheduledAt: string; mode: InterviewMode } | null;
  vacancy: { id: string; title: string; status: VacancyStatus; region: Region | null; employmentType: EmploymentType; company: { id: string; name: string; hasLogo: boolean } };
}

export interface SeekerApplication {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  submittedAt: string;
  updatedAt: string;
  coverLetterText: string | null;
  matchScore: number | null;
  vacancy: { id: string; title: string; status: VacancyStatus; region: Region | null; location: string | null; employmentType: EmploymentType; company: { id: string; name: string } };
  documents: ApplicationDocument[];
  statusHistory: StatusHistory[];
  interviews: Interview[];
}

export interface EmployerApplicationSummary {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  submittedAt: string;
  updatedAt: string;
  matchScore: number | null;
  vacancy: { id: string; title: string };
  applicant: { name: string; headline: string | null; region: Region | null; yearsOfExperience: number; highestEducationLevel: EducationLevel | null; topSkills: string[] };
}

export interface EmployerApplication {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  submittedAt: string;
  coverLetterText: string | null;
  employerNotes: string | null;
  matchScore: number | null;
  vacancy: { id: string; title: string; status: VacancyStatus };
  documents: ApplicationDocument[];
  statusHistory: StatusHistory[];
  interviews: Interview[];
  match: Match | null;
  allowedTransitions: ApplicationStatus[];
  applicant: {
    name: string;
    email: string;
    phone: string | null;
    headline: string | null;
    summary: string | null;
    region: Region | null;
    town: string | null;
    highestEducationLevel: EducationLevel | null;
    yearsOfExperience: number;
    educations: Education[];
    skills: { name: string; type: SkillType; proficiency: SkillProficiency }[];
    experiences: Experience[];
    certifications: Certification[];
  };
}

export interface Company {
  id: string;
  name: string;
  registrationNumber: string | null;
  industry: string | null;
  size: CompanySize | null;
  description: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  region: Region | null;
  address: string | null;
  status: CompanyStatus;
  statusReason: string | null;
  reviewedAt: string | null;
  hasLogo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCompany {
  id: string;
  name: string;
  industry: string | null;
  size: CompanySize | null;
  description: string | null;
  website: string | null;
  region: Region | null;
  hasLogo: boolean;
  openVacancies: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Prediction {
  id: string;
  predictedStatus: EmploymentPrediction;
  probabilities: Record<EmploymentPrediction, number>;
  featuresUsed?: Record<string, unknown>;
  inputFeatures?: Record<string, unknown>;
  modelName: string;
  modelVersion: string;
  createdAt: string;
  disclaimer?: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { email: string; role: Role } | null;
}
