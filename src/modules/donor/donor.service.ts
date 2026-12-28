import mongoose from "mongoose";

import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import { DONOR_BLOOD_GROUPS, IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";
import type { DonorRegistrationInput } from "./donor.validation.js";

export interface SignupDonorSource {
  id: string;
  name: string;
  role?: string;
  bloodGroup?: string | null;
  district?: string | null;
  upazila?: string | null;
}

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

const getAllDonors = async () => {
  const donors = await Donor.find();
  return donors;
};

const createDonor = async (payload: IDonor) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AppError("Invalid donor payload", 400);
  }

  const data: Record<string, unknown> = { ...payload };

  // Keep the existing donorLocation field populated from the form's separate
  // district/upazila inputs when no explicit location was supplied.
  if (!data.donorLocation && data.district && data.upazila) {
    data.donorLocation = `${String(data.upazila).trim()}, ${String(data.district).trim()}`;
  }

  // Optional enum/Date fields must be omitted rather than sent as empty strings.
  if (data.gender === "") delete data.gender;
  if (data.donationDate === "") delete data.donationDate;
  if (data.donorInformation === undefined || data.donorInformation === null) {
    data.donorInformation = "";
  }

  try {
    return await Donor.create(data);
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const messages = Object.values(error.errors).map((issue) => issue.message);
      throw new AppError(messages.join("; ") || "Invalid donor data", 400);
    }
    if (error instanceof mongoose.Error.CastError) {
      throw new AppError("Invalid donation date", 400);
    }
    throw error;
  }
};

const getDonorById = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid donor id", 400);
  }

  const donor = await Donor.findById(id);
  if (!donor) {
    throw new AppError("Donor not found", 404);
  }

  return donor;
};

/**
 * Idempotently create the donor profile linked to a newly registered donor.
 * Never runs for Admin/Volunteer roles and never creates duplicates.
 */
const createDonorProfileForUser = async (
  source: SignupDonorSource,
) => {
  if (source.role !== undefined && source.role !== "donor") return null;
  if (!mongoose.isValidObjectId(source.id)) return null;

  const userId = new mongoose.Types.ObjectId(source.id);
  const existing = await Donor.findOne({ userId }).lean();
  if (existing) return existing;

  const payload: Record<string, unknown> = {
    userId,
    name: source.name,
    donorInformation: "",
  };

  if (
    typeof source.bloodGroup === "string" &&
    (DONOR_BLOOD_GROUPS as readonly string[]).includes(source.bloodGroup)
  ) {
    payload.bloodGroup = source.bloodGroup;
  }

  const district =
    typeof source.district === "string" ? source.district.trim() : "";
  const upazila =
    typeof source.upazila === "string" ? source.upazila.trim() : "";
  if (district) payload.district = district;
  if (upazila) payload.upazila = upazila;
  if (district && upazila) {
    payload.donorLocation = `${upazila}, ${district}`;
  }

  try {
    return await Donor.create(payload);
  } catch (error) {
    if (isDuplicateKey(error)) {
      return await Donor.findOne({ userId }).lean();
    }
    throw error;
  }
};

/** Retrieve only the donor profile linked to the authenticated user's ID. */
const getDonorProfileForUser = async (userId: string) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError("Invalid user id", 400);
  }

  const donor = await Donor.findOne({ userId }).lean();
  if (!donor) {
    throw new AppError("Donor profile not found", 404);
  }
  return donor;
};

/** Safe registration projection for the authenticated donor's own dashboard. */
const toRegistrationResponse = (doc: IDonor & { _id: unknown }) => ({
  id: String(doc._id),
  userId: doc.userId ? String(doc.userId) : null,
  name: doc.name,
  phone: doc.phone ?? null,
  bloodGroup: doc.bloodGroup ?? null,
  gender: doc.gender ?? null,
  district: doc.district ?? null,
  upazila: doc.upazila ?? null,
  donorLocation: doc.donorLocation ?? null,
  donationDate: doc.donationDate ?? null,
  donationStatus: doc.donationStatus ?? "pending",
  donorInformation: doc.donorInformation ?? "",
  registrationDate: doc.createdAt ?? null,
  createdAt: doc.createdAt ?? null,
  updatedAt: doc.updatedAt ?? null,
});

/**
 * Idempotent donor registration for the authenticated Better Auth user.
 * Updates the existing linked profile (e.g. the auto-created signup profile)
 * instead of creating a duplicate, and never trusts a client-supplied userId.
 */
const registerDonorForUser = async (
  actor: AuthenticatedUser,
  input: DonorRegistrationInput,
) => {
  if (!mongoose.isValidObjectId(actor.id)) {
    throw new AppError("Invalid authenticated user id", 401);
  }
  if (actor.status !== "active") {
    throw new AppError("Blocked accounts cannot register as donors", 403);
  }

  const userId = new mongoose.Types.ObjectId(actor.id);
  const update = {
    ...input,
    donorLocation: `${input.upazila}, ${input.district}`,
  };

  try {
    const doc = await Donor.findOneAndUpdate(
      { userId },
      {
        $set: update,
        $setOnInsert: { userId, donationStatus: "pending" },
      },
      { upsert: true, new: true, runValidators: true },
    ).lean<IDonor & { _id: unknown }>();

    if (!doc) throw new AppError("Unable to save donor registration", 500);
    return toRegistrationResponse(doc);
  } catch (error) {
    if (isDuplicateKey(error)) {
      // Concurrent first-time upsert: fall back to updating the existing row.
      const existing = await Donor.findOneAndUpdate(
        { userId },
        { $set: update },
        { new: true, runValidators: true },
      ).lean<IDonor & { _id: unknown }>();
      if (!existing) throw new AppError("Unable to save donor registration", 500);
      return toRegistrationResponse(existing);
    }
    if (error instanceof mongoose.Error.ValidationError) {
      const messages = Object.values(error.errors).map((issue) => issue.message);
      throw new AppError(messages.join("; ") || "Invalid donor data", 400);
    }
    throw error;
  }
};

/** Retrieve only the authenticated user's linked donor registration. */
const getDonorRegistrationForUser = async (userId: string) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError("Invalid user id", 400);
  }
  const doc = await Donor.findOne({ userId })
    .lean<IDonor & { _id: unknown }>();
  return doc ? toRegistrationResponse(doc) : null;
};

export const DonorService = {
  getAllDonors,
  createDonor,
  registerDonorForUser,
  getDonorRegistrationForUser,
  getDonorById,
  createDonorProfileForUser,
  getDonorProfileForUser,
};
