import type { NextFunction, Request, RequestHandler, Response } from "express";

import { USER_ROLES, type UserRole } from "../modules/user/user.interface.js";
import { sendError } from "../utils/apiResponse.js";
import { requireAuth } from "./requireAuth.js";

const [DONOR, VOLUNTEER, ADMIN] = USER_ROLES;

/**
 * Reusable role guard. Always runs authentication first and reads the role
 * from `req.authUser`, which `requireAuth` builds from the database user.
 * Request body, query and headers are never consulted for authorization.
 */
export const requireRole = (...allowedRoles: UserRole[]): RequestHandler => {
  if (allowedRoles.length === 0) {
    throw new Error("requireRole requires at least one role");
  }
  for (const role of allowedRoles) {
    if (!USER_ROLES.includes(role)) {
      throw new Error(`requireRole received an invalid role: ${role}`);
    }
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    void requireAuth(req, res, (error?: unknown) => {
      if (error) {
        next(error);
        return;
      }

      const user = req.authUser;
      if (!user) {
        sendError(res, 401, "Unauthorized");
        return;
      }

      if (!allowedRoles.includes(user.role)) {
        sendError(res, 403, "Forbidden");
        return;
      }

      next();
    });
  };
};

/** Named guards for the three assignment roles and their shared surfaces. */
export const requireDonor = requireRole(DONOR);
export const requireVolunteer = requireRole(VOLUNTEER);
export const requireAdmin = requireRole(ADMIN);
export const requireAdminOrVolunteer = requireRole(ADMIN, VOLUNTEER);
