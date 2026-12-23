import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";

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

export const DonorService = {
  getAllDonors,
  createDonor,
  getDonorById,
};
