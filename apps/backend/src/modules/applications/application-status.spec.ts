import { ApplicationStatus as S } from '@prisma/client';
import { EMPLOYER_TRANSITIONS, canEmployerTransition } from './application-status';

describe('employer application transitions', () => {
  it('covers every status', () => {
    expect(Object.keys(EMPLOYER_TRANSITIONS).sort()).toEqual(Object.values(S).sort());
  });

  it('allows the normal hiring path', () => {
    expect(canEmployerTransition(S.SUBMITTED, S.UNDER_REVIEW)).toBe(true);
    expect(canEmployerTransition(S.UNDER_REVIEW, S.SHORTLISTED)).toBe(true);
    expect(canEmployerTransition(S.SHORTLISTED, S.ACCEPTED)).toBe(true);
  });

  it('never lets employers set INTERVIEW_SCHEDULED or WITHDRAWN directly', () => {
    for (const from of Object.values(S)) {
      expect(canEmployerTransition(from, S.INTERVIEW_SCHEDULED)).toBe(false);
      expect(canEmployerTransition(from, S.WITHDRAWN)).toBe(false);
    }
  });

  it('treats accepted and withdrawn applications as final', () => {
    expect(EMPLOYER_TRANSITIONS[S.ACCEPTED]).toEqual([]);
    expect(EMPLOYER_TRANSITIONS[S.WITHDRAWN]).toEqual([]);
  });

  it('lets a rejection be reconsidered', () => {
    expect(canEmployerTransition(S.REJECTED, S.UNDER_REVIEW)).toBe(true);
    expect(canEmployerTransition(S.REJECTED, S.ACCEPTED)).toBe(false);
  });
});
