import type { UserRole, UserStatus } from "../modules/user/user.interface.js";

/**
 * Verified identity attached to a request by the JWT middleware.
 * Every field is taken from the database user, never from client input or
 * unverified token claims.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export {};
