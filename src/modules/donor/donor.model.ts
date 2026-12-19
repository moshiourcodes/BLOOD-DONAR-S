
// import mongoose, { Schema } from "mongoose";
// import { IDonor } from "./donor.interface.js";

// const donorSchema = new Schema<IDonor>({
//   name: {
//     type: String,
//     required: true,
//   },
//   donarLocation: {
//     type: String,
//     required: true,
//   },
//   bloodGroup: {
//     type: String,
//     required: true,
//   },

//   donationDate: {
//     type: Date,
//     required: true,
//   },

//   donationStatus: {
//     type: String, // Added this line
//     enum: ["pending", "inprogress", "done", "canceled"],
//     default: "pending",
//   },
//   donorInformation: {
//     type: String,
//     required: true,
//   },

//   editButton: {
//     type: Boolean,
//     default: false,
//   },
//   deleteButton: {
//     type: Boolean,
//     default: false,
//   },
//   viewButton: {
//     type: Boolean,
//     default: false,
//   },
// },
// {
//   timestamps: true,
// });

// export const Donor = mongoose.model<IDonor>("Donor", donorSchema);









import mongoose, { Schema } from "mongoose";
import { IDonor } from "./donor.interface.js";

const donorSchema = new Schema<IDonor>(
  {
    name: {
      type: String,
      required: true,
    },

    donarLocation: {
      type: String,
      required: true,
    },

    bloodGroup: {
      type: String,
      required: true,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    },

    donationDate: {
      type: Date,
      required: true,
    },

    donationStatus: {
      type: String,
      enum: ["pending", "inprogress", "done", "canceled"],
      default: "pending",
    },

    donorInformation: {
      type: String,
      required: true,
    },

    editButton: {
      type: Boolean,
      default: false,
    },

    deleteButton: {
      type: Boolean,
      default: false,
    },

    viewButton: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Donor = mongoose.model<IDonor>("Donor", donorSchema);
