import mongoose, { Schema } from "mongoose";
import { IAdmin } from "./admin.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const adminSchema = new Schema<IAdmin>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      unique: true,
      match: [EMAIL_PATTERN, "Invalid email format"],
    },

    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
    },

    adminLocation: {
      type: String,
      required: [true, "Admin location is required"],
      trim: true,
    },

    adminInformation: {
      type: String,
      required: [true, "Admin information is required"],
      trim: true,
    },

    adminStatus: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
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
  },
);

export const Admin = mongoose.model<IAdmin>("Admin", adminSchema);
