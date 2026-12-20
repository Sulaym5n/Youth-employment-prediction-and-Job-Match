import { createHash, randomBytes } from 'crypto';

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** SHA-256 is appropriate for high-entropy random tokens (not for passwords). */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
