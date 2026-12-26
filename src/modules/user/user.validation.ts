import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import {
  BLOOD_GROUPS,
  USER_ROLES,
  USER_STATUSES,
  type UserRole,
  type UserStatus,
} from "./user.interface.js";

export type RoleChangeInput =
  | { type: "assign"; role: UserRole }
  | { type: "remove"; role: "admin" };

export interface ListQuery {
  status?: UserStatus;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const parseListQuery = (query: unknown): ListQuery => {
  const raw = isPlainObject(query) ? query : {};
  if (raw.status === undefined) return {};
  if (
    typeof raw.status !== "string" ||
    !(USER_STATUSES as readonly string[]).includes(raw.status)
  ) {
    throw new AppError("Invalid status filter", 400);
  }
  return { status: raw.status as UserStatus };
};

const readId = (id: string): string => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid user id", 400);
  }
  return id;
};

const readString = (
  body: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  allowNull = false,
): string | null | undefined => {
  const value = body[field];
  if (value === undefined) return undefined;
  if (value === null && allowNull) return null;
  if (typeof value !== "string") {
    throw new AppError(`Field "${field}" must be a string`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new AppError(
      `Field "${field}" must be between ${min} and ${max} characters`,
      400,
    );
  }
  return trimmed;
};

const ALLOWED_PROFILE_FIELDS = new Set([
  "name",
  "avatar",
  "bloodGroup",
  "district",
  "upazila",
]);

/** Whitelisted profile updates. Email, role and status are never writable. */
export const validateUpdateProfilePayload = (
  body: unknown,
): Record<string, string | null> => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid profile payload", 400);
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_PROFILE_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not allowed`, 400);
    }
  }

  const update: Record<string, string | null> = {};
  const name = readString(body, "name", 2, 120);
  if (name !== undefined) update.name = name;

  const avatar = readString(body, "avatar", 0, 500, true);
  if (avatar !== undefined) update.avatar = avatar || null;

  const bloodGroup = body.bloodGroup;
  if (bloodGroup !== undefined) {
    if (
      bloodGroup !== null &&
      bloodGroup !== "" &&
      (typeof bloodGroup !== "string" ||
        !(BLOOD_GROUPS as readonly string[]).includes(bloodGroup))
    ) {
      throw new AppError("Invalid blood group", 400);
    }
    update.bloodGroup = bloodGroup ? (bloodGroup as string) : null;
  }

  const district = readString(body, "district", 0, 100, true);
  if (district !== undefined) update.district = district || null;
  const upazila = readString(body, "upazila", 0, 100, true);
  if (upazila !== undefined) update.upazila = upazila || null;

  if (Object.keys(update).length === 0) {
    throw new AppError("No profile fields provided", 400);
  }
  return update;
};

export const validateUserStatusPayload = (body: unknown): UserStatus => {
  if (!isPlainObject(body) || body.status === undefined) {
    throw new AppError("Field \"status\" is required", 400);
  }
  if (
    typeof body.status !== "string" ||
    !(USER_STATUSES as readonly string[]).includes(body.status)
  ) {
    throw new AppError('status must be "active" or "blocked"', 400);
  }
  return body.status as UserStatus;
};

/**
 * Role management payload:
 * - `{ role: "admin" }` promotes an active Donor/Volunteer to Admin and stores
 *   their original role in `baseRole`.
 * - `{ role: "donor" | "volunteer" }` changes a normal role (Donor ↔ Volunteer).
 * - `{ removeRole: "admin" }` removes Admin privileges and restores `baseRole`.
 */
export const validateRoleChangePayload = (body: unknown): RoleChangeInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid role change payload", 400);
  }
  const hasRole = body.role !== undefined;
  const hasRemove = body.removeRole !== undefined;
  if (hasRole === hasRemove) {
    throw new AppError('Provide exactly one of "role" or "removeRole"', 400);
  }

  if (hasRemove) {
    if (body.removeRole !== "admin") {
      throw new AppError('removeRole must be "admin"', 400);
    }
    return { type: "remove", role: "admin" };
  }

  if (
    typeof body.role !== "string" ||
    !(USER_ROLES as readonly string[]).includes(body.role)
  ) {
    throw new AppError('role must be "donor", "volunteer" or "admin"', 400);
  }
  return { type: "assign", role: body.role as UserRole };
};

export const validateUserId = readId;
