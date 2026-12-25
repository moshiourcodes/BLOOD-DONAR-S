import { AppError } from "../../utils/AppError.js";
import type { CreateAdminInput } from "./admin.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_STATUSES = ["active", "inactive"] as const;

const ALLOWED_FIELDS = new Set([
  "name",
  "email",
  "password",
  "adminStatus",
  "phone",
  "adminLocation",
  "adminInformation",
  "editButton",
  "deleteButton",
  "viewButton",
]);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readString = (
  body: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  required: boolean,
): string | undefined => {
  const value = body[field];
  if (value === undefined) {
    if (required) throw new AppError(`Field "${field}" is required`, 400);
    return undefined;
  }
  if (typeof value !== "string") {
    throw new AppError(`Field "${field}" must be a string`, 400);
  }
  const trimmed = value.trim();
  if (required && trimmed.length < min) {
    throw new AppError(`Field "${field}" must be at least ${min} characters`, 400);
  }
  if (trimmed.length > max) {
    throw new AppError(`Field "${field}" must be at most ${max} characters`, 400);
  }
  return trimmed;
};

/** Strict validation for admin account creation (password is hashed in service). */
export const validateCreateAdminPayload = (
  body: unknown,
): CreateAdminInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid admin payload", 400);
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not allowed`, 400);
    }
  }

  const name = readString(body, "name", 2, 120, true);
  const email = readString(body, "email", 3, 254, true);
  const password = readString(body, "password", 8, 128, true);

  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new AppError("Invalid email format", 400);
  }
  if (!name || !password) {
    throw new AppError("Name, email and password are required", 400);
  }

  const status = body.adminStatus;
  if (
    typeof status !== "string" ||
    !(ADMIN_STATUSES as readonly string[]).includes(status)
  ) {
    throw new AppError("adminStatus must be \"active\" or \"inactive\"", 400);
  }

  const result: CreateAdminInput = {
    name,
    email: email.toLowerCase(),
    password,
    adminStatus: status as CreateAdminInput["adminStatus"],
  };

  const phone = readString(body, "phone", 0, 30, false);
  if (phone !== undefined) result.phone = phone;
  const adminLocation = readString(body, "adminLocation", 0, 150, false);
  if (adminLocation !== undefined) result.adminLocation = adminLocation;
  const adminInformation = readString(body, "adminInformation", 0, 1000, false);
  if (adminInformation !== undefined) result.adminInformation = adminInformation;

  return result;
};
