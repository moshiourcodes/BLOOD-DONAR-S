import mongoose, { Schema, type Types } from "mongoose";

import { BLOOD_GROUPS } from "../user/user.interface.js";
import {
  DONATION_REQUEST_STATUSES,
  type IDonationRequest,
} from "./donationRequest.interface.js";

const donationRequestSchema = new Schema<IDonationRequest>(
  {
    requesterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Optional aliases for legacy records created before ownership was
    // standardized on `requesterId`. Creation never writes these fields.
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      sparse: true,
    },
    donorId: {
      type: Schema.Types.ObjectId,
      ref: "Donor",
      required: false,
      sparse: true,
    },

    requesterName: {
      type: String,
      required: true,
      trim: true,
    },

    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    recipientName: {
      type: String,
      required: true,
      trim: true,
    },

    recipientDistrict: {
      type: String,
      required: true,
      trim: true,
    },

    recipientUpazila: {
      type: String,
      required: true,
      trim: true,
    },

    hospitalName: {
      type: String,
      required: true,
      trim: true,
    },

    fullAddress: {
      type: String,
      required: true,
      trim: true,
    },

    bloodGroup: {
      type: String,
      required: true,
      enum: BLOOD_GROUPS,
    },

    donationDate: {
      type: String,
      required: true,
      trim: true,
    },

    donationTime: {
      type: String,
      required: true,
      trim: true,
    },

    requestMessage: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: DONATION_REQUEST_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },

    donorName: {
      type: String,
      trim: true,
      default: undefined,
    },

    donorEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: undefined,
    },

    // Verified responding donor identity, saved atomically on acceptance.
    respondingDonorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    respondingDonorName: {
      type: String,
      trim: true,
      required: false,
    },
    respondingDonorEmail: {
      type: String,
      lowercase: true,
      trim: true,
      required: false,
    },
    respondingDonorPhone: {
      type: String,
      trim: true,
      required: false,
    },
    respondedAt: {
      type: Date,
      required: false,
    },
    completedAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true,
    collection: "donationrequests",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

donationRequestSchema.index(
  { bloodGroup: 1, recipientDistrict: 1, recipientUpazila: 1 },
);
donationRequestSchema.index({ createdAt: -1 });

donationRequestSchema.virtual("id").get(function (this: {
  _id: Types.ObjectId;
}) {
  return String(this._id);
});

export const DonationRequest = mongoose.model<IDonationRequest>(
  "DonationRequest",
  donationRequestSchema,
);
