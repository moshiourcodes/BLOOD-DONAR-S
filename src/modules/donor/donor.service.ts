import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { DONOR_BLOOD_GROUPS, IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";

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

export const DonorService = {
  getAllDonors,
  createDonor,
  getDonorById,
  createDonorProfileForUser,
  getDonorProfileForUser,
};
