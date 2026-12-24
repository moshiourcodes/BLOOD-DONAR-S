import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { BLOOD_GROUPS, type BloodGroup } from "../user/user.interface.js";
import {
  BLOOD_REQUEST_GENDERS,
  BLOOD_REQUEST_PATIENT_TYPES,
  BLOOD_REQUEST_URGENCIES,
  type BloodRequestGender,
  type BloodRequestPatientType,
  type BloodRequestUrgency,
  type CreateBloodRequestInput,
} from "./bloodRequest.interface.js";

const CREATE_FIELDS = [
  "patientName",
  "patientAge",
  "gender",
  "bloodGroup",
  "unitsNeeded",
  "patientType",
  "hospitalName",
  "location",
  "requiredDate",
  "urgency",
  "additionalInformation",
] as const satisfies readonly (keyof CreateBloodRequestInput)[];

/** `status` and timestamps are server-owned, never accepted from clients. */
const SERVER_OWNED_FIELDS = new Set([
  "id",
  "_id",
  "status",
  "createdAt",
  "updatedAt",
  "__v",
]);

const ALLOWED_FIELDS = new Set<string>(CREATE_FIELDS);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const assertAllowedFields = (body: Record<string, unknown>): void => {
  for (const key of Object.keys(body)) {
    if (SERVER_OWNED_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not client-writable`, 400);
    }
    if (!ALLOWED_FIELDS.has(key)) {
      throw new AppError(`Unknown field "${key}"`, 400);
    }
  }
};

const readString = (
  body: Record<string, unknown>,
  field: "patientName" | "hospitalName" | "location",
  min: number,
  max: number,
): string => {
  const value = body[field];
  if (typeof value !== "string") {
    throw new AppError(`Field "${field}" is required and must be a string`, 400);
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

const readInteger = (
  body: Record<string, unknown>,
  field: "patientAge" | "unitsNeeded",
  min: number,
  max: number,
): number => {
  const raw = body[field];
  const value = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new AppError(`Field "${field}" must be a whole number between ${min} and ${max}`, 400);
  }
  return value;
};

const readEnum = <T extends string>(
  body: Record<string, unknown>,
  field: string,
  values: readonly T[],
  message: string,
): T => {
  const value = body[field];
  if (typeof value !== "string" || !(values as readonly string[]).includes(value)) {
    throw new AppError(message, 400);
  }
  return value as T;
};

const readDate = (body: Record<string, unknown>): string => {
  const value = body.requiredDate;
  if (typeof value !== "string" || !DATE_PATTERN.test(value.trim())) {
    throw new AppError("Field \"requiredDate\" must use YYYY-MM-DD format", 400);
  }
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split("-").map(Number);
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new AppError("Invalid required date", 400);
  }
  return trimmed;
};

/** Strict create payload for the Request Blood form. */
export const validateCreatePayload = (
  body: unknown,
): CreateBloodRequestInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid blood request payload", 400);
  }
  assertAllowedFields(body);

  const additionalInformation = body.additionalInformation;
  if (
    additionalInformation !== undefined &&
    typeof additionalInformation !== "string"
  ) {
    throw new AppError("Field \"additionalInformation\" must be a string", 400);
  }
  const info = additionalInformation?.trim() ?? "";
  if (info.length > 500) {
    throw new AppError(
      "Field \"additionalInformation\" must be at most 500 characters",
      400,
    );
  }

  return {
    patientName: readString(body, "patientName", 2, 120),
    patientAge: readInteger(body, "patientAge", 0, 120),
    gender: readEnum<BloodRequestGender>(
      body,
      "gender",
      BLOOD_REQUEST_GENDERS,
      "Select a valid gender",
    ),
    bloodGroup: readEnum<BloodGroup>(
      body,
      "bloodGroup",
      BLOOD_GROUPS,
      "Select a valid blood group",
    ),
    unitsNeeded: readInteger(body, "unitsNeeded", 1, 100),
    patientType: readEnum<BloodRequestPatientType>(
      body,
      "patientType",
      BLOOD_REQUEST_PATIENT_TYPES,
      "Select a valid patient type",
    ),
    hospitalName: readString(body, "hospitalName", 2, 150),
    location: readString(body, "location", 2, 150),
    requiredDate: readDate(body),
    urgency: body.urgency === undefined
      ? "Emergency"
      : readEnum<BloodRequestUrgency>(
          body,
          "urgency",
          BLOOD_REQUEST_URGENCIES,
          "Select a valid urgency level",
        ),
    additionalInformation: info,
  };
};

export const validateObjectId = (id: string): string => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid blood request id", 400);
  }
  return id;
};
