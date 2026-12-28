import { AppError } from "../../utils/AppError.js";
import {
  DONOR_BLOOD_GROUPS,
  DONOR_GENDERS,
  DONOR_PHONE_PATTERN,
  type DonorBloodGroup,
  type DonorGender,
} from "./donor.interface.js";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readString = (
  body: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  required: boolean,
): string | undefined => {
  const raw = body[field];
  if (raw === undefined || raw === null || raw === "") {
    if (required) throw new AppError(`Field "${field}" is required`, 400);
    return undefined;
  }
  if (typeof raw !== "string") {
    throw new AppError(`Field "${field}" must be a string`, 400);
  }
  const trimmed = raw.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new AppError(
      `Field "${field}" must be between ${min} and ${max} characters`,
      400,
    );
  }
  return trimmed;
};

export interface DonorRegistrationInput {
  name: string;
  phone: string;
  bloodGroup: DonorBloodGroup;
  gender?: DonorGender;
  district: string;
  upazila: string;
  donationDate?: Date;
  donorInformation?: string;
}

/** Strict validation for the logged-in Donor Registration form. */
export const validateDonorRegistration = (
  body: unknown,
): DonorRegistrationInput => {
  if (!isPlainObject(body)) {
    throw new AppError("Invalid donor registration payload", 400);
  }

  const name = readString(body, "name", 2, 120, true);
  const phone = readString(body, "phone", 11, 11, true);
  const district = readString(body, "district", 2, 100, true);
  const upazila = readString(body, "upazila", 2, 100, true);
  const donorInformation = readString(body, "donorInformation", 0, 1000, false);

  if (!name || !phone || !district || !upazila) {
    throw new AppError("Name, phone, district and upazila are required", 400);
  }
  if (!DONOR_PHONE_PATTERN.test(phone)) {
    throw new AppError("Enter a valid Bangladesh phone number", 400);
  }

  const bloodGroup = body.bloodGroup;
  if (
    typeof bloodGroup !== "string" ||
    !(DONOR_BLOOD_GROUPS as readonly string[]).includes(bloodGroup)
  ) {
    throw new AppError("Select a valid blood group", 400);
  }

  let gender: DonorGender | undefined;
  if (body.gender !== undefined && body.gender !== null && body.gender !== "") {
    if (
      typeof body.gender !== "string" ||
      !(DONOR_GENDERS as readonly string[]).includes(body.gender)
    ) {
      throw new AppError("Select a valid gender", 400);
    }
    gender = body.gender as DonorGender;
  }

  let donationDate: Date | undefined;
  if (
    body.donationDate !== undefined &&
    body.donationDate !== null &&
    body.donationDate !== ""
  ) {
    if (typeof body.donationDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.donationDate)) {
      throw new AppError("Last donation date must use YYYY-MM-DD format", 400);
    }
    const parsed = new Date(`${body.donationDate}T00:00:00.000Z`);
    const [y, m, d] = body.donationDate.split("-").map(Number);
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() + 1 !== m ||
      parsed.getUTCDate() !== d
    ) {
      throw new AppError("Invalid last donation date", 400);
    }
    donationDate = parsed;
  }

  return {
    name,
    phone,
    bloodGroup: bloodGroup as DonorBloodGroup,
    district,
    upazila,
    ...(gender ? { gender } : {}),
    ...(donationDate ? { donationDate } : {}),
    ...(donorInformation !== undefined ? { donorInformation } : {}),
  };
};
