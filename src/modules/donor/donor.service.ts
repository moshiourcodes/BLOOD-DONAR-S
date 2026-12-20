import { IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";

const getAllDonors = async () => {
  const donors = await Donor.find();
  return donors;
};

const createDonor = async (payload: IDonor) => {
  const existingDonor = await Donor.findOne({ donorCode: payload.donorCode });
  if (existingDonor) {
    throw new Error(
      `Donor with code $ {playload . branchCode} already exists.`,
    );
  }
  const donor = await Donor.create(payload);

  console.log("Donor created successfully:", donor);

  return donor;
};

const getDonorById = async (id: string) => {
  const donor = await Donor.findById(id);

  if (!donor) {
    throw new Error(`Donor with id $ (id) not found.`);
  }

  return donor;
};

export const DonorService = {
  getAllDonors,
  createDonor,
  getDonorById,
};
