import mongoose, { Schema, type Types } from "mongoose";

import { DONOR_BLOOD_GROUPS, DONOR_GENDERS } from "../donor/donor.interface.js";
import { DONATION_REQUEST_STATUSES } from "../donationRequest/donationRequest.interface.js";
import type { IDonorSubmission } from "./donorSubmission.interface.js";

/** One document per public "Become a Blood Donor" form submission. */
const donorSubmissionSchema = new Schema<IDonorSubmission>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    donorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    donorName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    bloodGroup: {
      type: String,
      required: true,
      enum: DONOR_BLOOD_GROUPS,
    },
    gender: {
      type: String,
      required: false,
      enum: DONOR_GENDERS,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    upazila: {
      type: String,
      required: true,
      trim: true,
    },
    donorInformation: {
      type: String,
      required: false,
      trim: true,
      default: "",
    },
    donationDate: {
      type: Date,
      required: false,
    },
    submissionDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    donationStatus: {
      type: String,
      enum: DONATION_REQUEST_STATUSES,
      default: "pending",
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "donorsubmissions",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

donorSubmissionSchema.index({ userId: 1, createdAt: -1 });
donorSubmissionSchema.index({ createdAt: -1 });

donorSubmissionSchema.virtual("id").get(function (this: { _id: Types.ObjectId }) {
  return String(this._id);
});

export const DonorSubmission = mongoose.model<IDonorSubmission>(
  "DonorSubmission",
  donorSubmissionSchema,
);
