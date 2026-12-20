export const NOTIFICATIONS_QUEUE = 'notifications';

export type NotificationJob =
  | { kind: 'vacancy-published'; vacancyId: string }
  | { kind: 'deliver-email'; deliveryId: string }
  | { kind: 'close-expired-vacancies' };

/**
 * Deterministic BullMQ job id (used for de-duplication). BullMQ reserves ":"
 * as its Redis key separator and rejects custom ids that contain it.
 */
export function jobId(...parts: string[]): string {
  return parts.map((p) => p.replace(/:/g, '-')).join('__');
}
