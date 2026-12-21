import mongoose from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";

const getAllDonors = async () => {
  const donors = await Donor.find();
  return donors;
};

const createDonor = async (payload: IDonor) => {
  if (!payload || typeof payload !== "object") {
    throw new AppError("Invalid donor payload", 400);
  }

  // The previous lookup used a non-existent `donorCode` field. Creation is
  // intentionally left to the Mongoose schema validators and unique indexes.
  const donor = await Donor.create(payload);
  return donor;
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
