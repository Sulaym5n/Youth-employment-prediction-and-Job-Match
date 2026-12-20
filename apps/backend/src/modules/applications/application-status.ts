import { ApplicationStatus as S } from '@prisma/client';

/**
 * Allowed transitions an employer may make. INTERVIEW_SCHEDULED is reached
 * only by scheduling an interview; WITHDRAWN only by the applicant.
 */
export const EMPLOYER_TRANSITIONS: Record<S, S[]> = {
  [S.SUBMITTED]: [S.UNDER_REVIEW, S.SHORTLISTED, S.REJECTED],
  [S.UNDER_REVIEW]: [S.SHORTLISTED, S.REJECTED],
  [S.SHORTLISTED]: [S.UNDER_REVIEW, S.ACCEPTED, S.REJECTED],
  [S.INTERVIEW_SCHEDULED]: [S.SHORTLISTED, S.ACCEPTED, S.REJECTED],
  [S.ACCEPTED]: [],
  [S.REJECTED]: [S.UNDER_REVIEW],
  [S.WITHDRAWN]: [],
};

export const WITHDRAWABLE: S[] = [S.SUBMITTED, S.UNDER_REVIEW, S.SHORTLISTED, S.INTERVIEW_SCHEDULED];
export const INTERVIEWABLE: S[] = [S.SUBMITTED, S.UNDER_REVIEW, S.SHORTLISTED, S.INTERVIEW_SCHEDULED];

export const STATUS_LABEL: Record<S, string> = {
  [S.SUBMITTED]: 'Submitted',
  [S.UNDER_REVIEW]: 'Under review',
  [S.SHORTLISTED]: 'Shortlisted',
  [S.INTERVIEW_SCHEDULED]: 'Interview scheduled',
  [S.ACCEPTED]: 'Accepted',
  [S.REJECTED]: 'Not selected',
  [S.WITHDRAWN]: 'Withdrawn',
};

export function canEmployerTransition(from: S, to: S): boolean {
  return EMPLOYER_TRANSITIONS[from].includes(to);
}
