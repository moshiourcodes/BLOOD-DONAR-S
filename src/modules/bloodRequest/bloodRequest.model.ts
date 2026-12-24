import mongoose, { Schema, type Types } from "mongoose";

import { BLOOD_GROUPS } from "../user/user.interface.js";
import {
  BLOOD_REQUEST_GENDERS,
  BLOOD_REQUEST_PATIENT_TYPES,
  BLOOD_REQUEST_STATUSES,
  BLOOD_REQUEST_URGENCIES,
  type IBloodRequest,
} from "./bloodRequest.interface.js";

/**
 * Mongoose view of the dedicated `bloodrequests` collection.
 * No reference to the `donors` collection and no donor side effects.
 */
const bloodRequestSchema = new Schema<IBloodRequest>(
  {
    patientName: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
    },

    patientAge: {
      type: Number,
      required: [true, "Patient age is required"],
      min: [0, "Patient age must be between 0 and 120"],
      max: [120, "Patient age must be between 0 and 120"],
    },

    gender: {
      type: String,
      required: [true, "Gender is required"],
      enum: {
        values: BLOOD_REQUEST_GENDERS,
        message: "Select a valid gender",
      },
    },

    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "Select a valid blood group",
      },
    },

    unitsNeeded: {
      type: Number,
      required: [true, "Units needed is required"],
      min: [1, "Units needed must be between 1 and 100"],
      max: [100, "Units needed must be between 1 and 100"],
    },

    patientType: {
      type: String,
      required: [true, "Patient type is required"],
      enum: {
        values: BLOOD_REQUEST_PATIENT_TYPES,
        message: "Select a valid patient type",
      },
    },

    hospitalName: {
      type: String,
      required: [true, "Hospital name is required"],
      trim: true,
    },

    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },

    requiredDate: {
      type: String,
      required: [true, "Required date is required"],
      trim: true,
    },

    urgency: {
      type: String,
      required: true,
      enum: {
        values: BLOOD_REQUEST_URGENCIES,
        message: "Select a valid urgency level",
      },
      default: "Emergency",
    },

    additionalInformation: {
      type: String,
      required: false,
      trim: true,
      maxlength: [500, "Additional information must be at most 500 characters"],
      default: "",
    },

    status: {
      type: String,
      enum: BLOOD_REQUEST_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "bloodrequests",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

bloodRequestSchema.index({ bloodGroup: 1, location: 1 });
bloodRequestSchema.index({ createdAt: -1 });

bloodRequestSchema.virtual("id").get(function (this: {
  _id: Types.ObjectId;
}) {
  return String(this._id);
});

export const BloodRequest = mongoose.model<IBloodRequest>(
  "BloodRequest",
  bloodRequestSchema,
);
