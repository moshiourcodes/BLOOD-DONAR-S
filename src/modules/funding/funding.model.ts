import mongoose, { Schema, type Types } from "mongoose";

import type { IFunding } from "./funding.interface.js";

const fundingSchema = new Schema<IFunding>(
  {
    contributorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    contributorName: {
      type: String,
      required: true,
      trim: true,
    },
    contributorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, "Funding amount must be at least 1"],
      max: [1000000, "Funding amount must be at most 1000000"],
    },
    fundingDate: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      default: "direct",
      trim: true,
    },
    transactionId: {
      type: String,
      required: false,
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: "funding",
    toJSON: { virtuals: true },
  },
);

fundingSchema.virtual("id").get(function (this: { _id: Types.ObjectId }) {
  return String(this._id);
});

export const Funding = mongoose.model<IFunding>("Funding", fundingSchema);
