import { jobId } from './notification.jobs';

describe('jobId', () => {
  it('never contains ":" (rejected by BullMQ)', () => {
    expect(jobId('email', 'a:b', 'retry-2026-12-18T02:00:00Z')).not.toContain(':');
  });

  it('is deterministic so duplicate jobs are de-duplicated', () => {
    expect(jobId('vacancy-published', 'abc')).toBe(jobId('vacancy-published', 'abc'));
    expect(jobId('vacancy-published', 'abc')).not.toBe(jobId('vacancy-published', 'abd'));
  });
});
