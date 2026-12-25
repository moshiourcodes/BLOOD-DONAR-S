import { AppError } from "../../utils/AppError.js";
import type { IVolunteer } from "./volunteer.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VOLUNTEER_STATUSES = ["pending", "approved", "rejected"] as const;

const ALLOWED_FIELDS = new Set([
  "name",
  "email",
  "phone",
  "volunteerLocation",
  "volunteerInformation",
  "volunteerStatus",
  "editButton",
  "deleteButton",
  "viewButton",
  "password",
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

const readBoolean = (
  body: Record<string, unknown>,
  field: string,
): boolean | undefined => {
  const value = body[field];
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new AppError(`Field "${field}" must be a boolean`, 400);
  }
  return value;
};

export interface CreateVolunteerInput {
  name: string;
  email: string;
  phone: string;
  volunteerLocation: string;
  volunteerInformation: string;
  password: string;
  volunteerStatus?: IVolunteer["volunteerStatus"];
  editButton?: boolean;
  deleteButton?: boolean;
  viewButton?: boolean;
}

/** Strict validation for admin-created volunteer accounts with login credentials. */
export const validateCreateVolunteerPayload = (
  body: unknown,
): CreateVolunteerInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid volunteer payload", 400);
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not allowed`, 400);
    }
  }

  const name = readString(body, "name", 2, 120, true);
  const email = readString(body, "email", 3, 254, true);
  const phone = readString(body, "phone", 1, 30, true);
  const volunteerLocation = readString(body, "volunteerLocation", 1, 150, true);
  const volunteerInformation = readString(
    body,
    "volunteerInformation",
    1,
    1000,
    true,
  );
  const password = readString(body, "password", 8, 128, true);

  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new AppError("Invalid email format", 400);
  }
  if (!name || !phone || !volunteerLocation || !volunteerInformation || !password) {
    throw new AppError(
      "Name, email, phone, location, information and password are required",
      400,
    );
  }

  const result: CreateVolunteerInput = {
    name,
    email: email.toLowerCase(),
    phone,
    volunteerLocation,
    volunteerInformation,
    password,
  };

  const status = body.volunteerStatus;
  if (status !== undefined) {
    if (
      typeof status !== "string" ||
      !(VOLUNTEER_STATUSES as readonly string[]).includes(status)
    ) {
      throw new AppError(
        'volunteerStatus must be "pending", "approved" or "rejected"',
        400,
      );
    }
    result.volunteerStatus = status as CreateVolunteerInput["volunteerStatus"];
  }

  const editButton = readBoolean(body, "editButton");
  if (editButton !== undefined) result.editButton = editButton;
  const deleteButton = readBoolean(body, "deleteButton");
  if (deleteButton !== undefined) result.deleteButton = deleteButton;
  const viewButton = readBoolean(body, "viewButton");
  if (viewButton !== undefined) result.viewButton = viewButton;

  return result;
};
