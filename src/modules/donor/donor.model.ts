// import mongoose, { Schema } from "mongoose";
// import { IDonor } from "./donor.interface.js";

// const donorSchema = new Schema<IDonor>(
//   {
//     name: {
//       type: String,
//       required: true,
//     },

//     donarLocation: {
//       type: String,
//       required: true,
//     },

//     bloodGroup: {
//       type: String,
//       required: true,
//       enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
//     },

//     donationDate: {
//       type: Date,
//       required: true,
//     },

//     donationStatus: {
//       type: String,
//       enum: ["pending", "inprogress", "done", "canceled"],
//       default: "pending",
//     },

//     donorInformation: {
//       type: String,
//       required: true,
//     },

//     editButton: {
//       type: Boolean,
//       default: false,
//     },

//     deleteButton: {
//       type: Boolean,
//       default: false,
//     },

//     viewButton: {
//       type: Boolean,
//       default: false,
//     },
//   },
//   {
//     timestamps: true,
//   },
// );

// export const Donor = mongoose.model<IDonor>("Donor", donorSchema);











import mongoose, { Schema } from "mongoose";
import {
  DONOR_BLOOD_GROUPS,
  DONOR_GENDERS,
  DONOR_PHONE_PATTERN,
  IDonor,
} from "./donor.interface.js";

/** Mongoose's `Donor` model maps to the existing `donors` collection. */
const donorSchema = new Schema<IDonor>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      unique: true,
      sparse: true,
    },

    name: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
    },

    phone: {
      type: String,
      required: false,
      trim: true,
      match: [DONOR_PHONE_PATTERN, "Enter a valid Bangladesh phone number"],
    },

    bloodGroup: {
      type: String,
      required: false,
      enum: {
        values: DONOR_BLOOD_GROUPS,
        message: "Select a valid blood group",
      },
    },

    gender: {
      type: String,
      required: false,
      enum: {
        values: DONOR_GENDERS,
        message: "Select a valid gender",
      },
    },

    district: {
      type: String,
      required: false,
      trim: true,
    },

    upazila: {
      type: String,
      required: false,
      trim: true,
    },

    donorLocation: {
      type: String,
      required: false,
      trim: true,
    },

    donationDate: {
      type: Date,
      required: false,
    },

    donationStatus: {
      type: String,
      enum: ["pending", "inprogress", "done", "canceled"],
      default: "pending",
    },

    donorInformation: {
      type: String,
      required: false,
      trim: true,
      default: "",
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
    collection: "donors",
  }
);

export const Donor = mongoose.model<IDonor>("Donor", donorSchema);
