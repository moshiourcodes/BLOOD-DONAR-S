import mongoose, { Schema, type Types } from "mongoose";

import {
  FUNDING_PAYMENT_STATUSES,
  type IFunding,
} from "./funding.interface.js";

const fundingSchema = new Schema<IFunding>(
  {
    contributorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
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
    currency: {
      type: String,
      default: "bdt",
      lowercase: true,
      trim: true,
    },
    fundingDate: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      default: "stripe",
      trim: true,
    },
    transactionId: {
      type: String,
      required: false,
      trim: true,
    },
    stripeCheckoutSessionId: {
      type: String,
      required: false,
      trim: true,
      unique: true,
      sparse: true,
    },
    stripePaymentIntentId: {
      type: String,
      required: false,
      trim: true,
      index: true,
    },
    stripeEventId: {
      type: String,
      required: false,
      trim: true,
      unique: true,
      sparse: true,
    },
    paymentStatus: {
      type: String,
      enum: FUNDING_PAYMENT_STATUSES,
      default: "pending",
      required: false,
      index: true,
    },
    paymentDate: {
      type: Date,
      required: false,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "funding",
    toJSON: { virtuals: true },
  },
);

fundingSchema.index({ paymentStatus: 1, fundingDate: -1 });
fundingSchema.index({ userId: 1, createdAt: -1 });

fundingSchema.virtual("id").get(function (this: { _id: Types.ObjectId }) {
  return String(this._id);
});

export const Funding = mongoose.model<IFunding>("Funding", fundingSchema);
