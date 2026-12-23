import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { BLOOD_GROUPS, type BloodGroup } from "../user/user.interface.js";
import {
  DONATION_REQUEST_STATUSES,
  type CreateDonationRequestInput,
  type DonationRequestStatus,
  type UpdateDonationRequestInput,
} from "./donationRequest.interface.js";

const CREATE_FIELDS = [
  "recipientName",
  "recipientDistrict",
  "recipientUpazila",
  "hospitalName",
  "fullAddress",
  "bloodGroup",
  "donationDate",
  "donationTime",
  "requestMessage",
] as const satisfies readonly (keyof CreateDonationRequestInput)[];

/** Identity, status and donor fields are server-owned and never client-writable. */
const SERVER_OWNED_FIELDS = new Set([
  "id",
  "_id",
  "requesterId",
  "requesterName",
  "requesterEmail",
  "status",
  "donorName",
  "donorEmail",
  "createdAt",
  "updatedAt",
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_PAGE_SIZE = 100;

type EditableField = (typeof CREATE_FIELDS)[number];

export type TerminalDonationStatus = "done" | "canceled";

export interface ListQuery {
  status?: DonationRequestStatus;
  page: number;
  limit: number;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const assertAllowedFields = (
  body: Record<string, unknown>,
  allowed: ReadonlySet<string>,
): void => {
  for (const key of Object.keys(body)) {
    if (SERVER_OWNED_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not client-writable`, 400);
    }
    if (!allowed.has(key)) {
      throw new AppError(`Unknown field "${key}"`, 400);
    }
  }
};

const readString = (
  body: Record<string, unknown>,
  field: EditableField,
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

const readBloodGroup = (body: Record<string, unknown>): BloodGroup => {
  const value = body.bloodGroup;
  if (typeof value !== "string") {
    throw new AppError("Field \"bloodGroup\" is required", 400);
  }
  if (!(BLOOD_GROUPS as readonly string[]).includes(value)) {
    throw new AppError("Invalid blood group", 400);
  }
  return value as BloodGroup;
};

const readDonationDate = (body: Record<string, unknown>): string => {
  const value = body.donationDate;
  if (typeof value !== "string" || !DATE_PATTERN.test(value.trim())) {
    throw new AppError("Field \"donationDate\" must use YYYY-MM-DD format", 400);
  }
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split("-").map(Number);
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new AppError("Invalid donation date", 400);
  }
  return trimmed;
};

const readDonationTime = (body: Record<string, unknown>): string => {
  const value = body.donationTime;
  if (typeof value !== "string" || !TIME_PATTERN.test(value.trim())) {
    throw new AppError("Field \"donationTime\" must use HH:mm (24-hour) format", 400);
  }
  return value.trim();
};

const readField = (
  body: Record<string, unknown>,
  field: EditableField,
): string => {
  switch (field) {
    case "recipientName":
      return readString(body, field, 2, 120);
    case "recipientDistrict":
    case "recipientUpazila":
      return readString(body, field, 2, 100);
    case "hospitalName":
      return readString(body, field, 2, 150);
    case "fullAddress":
      return readString(body, field, 5, 300);
    case "requestMessage":
      return readString(body, field, 5, 2000);
    case "bloodGroup":
      return readBloodGroup(body);
    case "donationDate":
      return readDonationDate(body);
    case "donationTime":
      return readDonationTime(body);
  }
};

/** Validate a strict create payload. Server-owned fields are rejected. */
export const validateCreatePayload = (
  body: unknown,
): CreateDonationRequestInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid donation request payload", 400);
  }
  assertAllowedFields(body, new Set<string>(CREATE_FIELDS));

  return {
    recipientName: readField(body, "recipientName"),
    recipientDistrict: readField(body, "recipientDistrict"),
    recipientUpazila: readField(body, "recipientUpazila"),
    hospitalName: readField(body, "hospitalName"),
    fullAddress: readField(body, "fullAddress"),
    bloodGroup: readBloodGroup(body),
    donationDate: readDonationDate(body),
    donationTime: readDonationTime(body),
    requestMessage: readField(body, "requestMessage"),
  };
};

/** Validate a partial detail edit. Status and identity fields are rejected. */
export const validateUpdatePayload = (
  body: unknown,
): UpdateDonationRequestInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid donation request payload", 400);
  }
  assertAllowedFields(body, new Set<string>(CREATE_FIELDS));

  const keys = Object.keys(body) as EditableField[];
  if (keys.length === 0) {
    throw new AppError("At least one editable field is required", 400);
  }

  const result: UpdateDonationRequestInput = {};
  for (const field of keys) {
    if (field === "bloodGroup") {
      result.bloodGroup = readBloodGroup(body);
    } else if (field === "donationDate") {
      result.donationDate = readDonationDate(body);
    } else if (field === "donationTime") {
      result.donationTime = readDonationTime(body);
    } else {
      result[field] = readField(body, field);
    }
  }
  return result;
};

/** Status endpoint accepts only the terminal outcomes of an in-progress request. */
export const validateStatusPayload = (body: unknown): TerminalDonationStatus => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid status payload", 400);
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "status") {
    throw new AppError("Only the status field is allowed", 400);
  }
  const status = body.status;
  if (status !== "done" && status !== "canceled") {
    throw new AppError("Only \"done\" or \"canceled\" status is allowed", 400);
  }
  return status;
};

export const validateObjectId = (id: string): string => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid donation request id", 400);
  }
  return id;
};

export const parseListQuery = (query: unknown): ListQuery => {
  const raw = isPlainObject(query) ? query : {};

  let status: DonationRequestStatus | undefined;
  if (raw.status !== undefined) {
    if (
      typeof raw.status !== "string" ||
      !(DONATION_REQUEST_STATUSES as readonly string[]).includes(raw.status)
    ) {
      throw new AppError("Invalid status filter", 400);
    }
    status = raw.status as DonationRequestStatus;
  }

  const parsePositiveInt = (value: unknown, fallback: number): number => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      throw new AppError("Invalid pagination value", 400);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new AppError("Invalid pagination value", 400);
    }
    return parsed;
  };

  return {
    status,
    page: parsePositiveInt(raw.page, 1),
    limit: Math.min(parsePositiveInt(raw.limit, 20), MAX_PAGE_SIZE),
  };
};
