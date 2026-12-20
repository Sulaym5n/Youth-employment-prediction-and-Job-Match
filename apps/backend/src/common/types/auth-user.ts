import { Role } from '@prisma/client';

/** The identity attached to `request.user` after JWT validation. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface JwtAccessPayload {
  sub: string;
  email: string;
  role: Role;
}
