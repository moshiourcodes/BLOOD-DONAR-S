// import { IDonor } from "./donor.interface.js";
// import { Donor } from "./donor.model.js";

// const getAllDonors = () => {
//   // Logic to retrieve all donors from the database or any data source
//   const donors = [
//     {
//       name: "Mohammad Rahman",
//       donarLocation: "Mirpur, Dhaka",
//       bloodGroup: "A+",
//       donationDate: new Date("2026-12-25"),
//       donationStatus: "pending",
//       donorInformation: "Blood needed for a patient at Dhaka Medical College Hospital.",
//       editButton: false,
//       deleteButton: false,
//       viewButton: false,
//     },
//     {
//       name: "Sadia Akter",
//       donarLocation: "Uttara, Dhaka",
//       bloodGroup: "B+",
//       donationDate: new Date("2026-12-26"),
//       donationStatus: "inprogress",
//       donorInformation: "Blood required for an emergency surgery patient.",
//       editButton: false,
//       deleteButton: false,
//       viewButton: false,
//     },

   
//   ];

//   return donors;
// };

// const createDonor = async (payload: IDonor) => {
//   const donor = await Donor.create(payload);
//   console.log('Donor created ', donor)
//   return donor;
// };

// export const DonorService = {
//   getAllDonors,
//   createDonor,
// };











import { IDonor } from "./donor.interface.js";
import { Donor } from "./donor.model.js";

const getAllDonors = async () => {
  const donors = await Donor.find();
  return donors;
};

const createDonor = async (payload: IDonor) => {
  const donor = await Donor.create(payload);

  console.log("Donor created successfully:", donor);

  return donor;
};

export const DonorService = {
  getAllDonors,
  createDonor,
};
