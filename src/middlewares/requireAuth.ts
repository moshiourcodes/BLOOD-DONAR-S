import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

import { getAuthInstance } from "../config/authInstance.js";
import { User } from "../modules/user/user.model.js";
import type { AuthenticatedUser } from "../types/auth.js";
import { sendError } from "../utils/apiResponse.js";

const BEARER_PATTERN = /^Bearer\s+([^\s]+)$/i;

/**
 * Reusable JWT guard for future private routes.
 *
 * The token is verified with Better Auth's supported `auth.api.verifyJWT`
 * endpoint. Only the `sub` claim is used as an identity hint; the authoritative
 * role/status/email/name are read from the shared `user` collection on every
 * request, so stale or forged claims cannot grant access.
 */
export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const auth = getAuthInstance();
  if (!auth) {
    sendError(res, 401, "Unauthorized");
    return;
  }

  const header = req.headers.authorization;
  if (typeof header !== "string" || header.trim() === "") {
    sendError(res, 401, "Authorization header is required");
    return;
  }

  const match = BEARER_PATTERN.exec(header.trim());
  if (!match) {
    sendError(res, 401, "Invalid authorization header");
    return;
  }

  let subject: string | undefined;
  try {
    const result = await auth.api.verifyJWT({ body: { token: match[1] ?? "" } });
    const payload = result?.payload;
    if (typeof payload?.sub === "string" && payload.sub.length > 0) {
      subject = payload.sub;
    }
  } catch {
    // All verification failures are reported identically to the caller.
  }

  if (!subject || !mongoose.isValidObjectId(subject)) {
    sendError(res, 401, "Invalid or expired token");
    return;
  }

  let user;
  try {
    user = await User.findById(subject).lean();
  } catch (error) {
    next(error);
    return;
  }

  if (!user) {
    sendError(res, 401, "User not found");
    return;
  }

  if (user.status !== "active") {
    sendError(res, 403, "Account is blocked");
    return;
  }

  const authUser: AuthenticatedUser = {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
  };

  req.authUser = authUser;
  next();
};

export default requireAuth;
