import mongoose, { Schema } from "mongoose";
import { IAdmin } from "./admin.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const adminSchema = new Schema<IAdmin>(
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

    passwordHash: {
      type: String,
      required: false,
      select: false,
    },

    phone: {
      type: String,
      required: false,
      trim: true,
      default: "",
    },

    adminLocation: {
      type: String,
      required: false,
      trim: true,
      default: "",
    },

    adminInformation: {
      type: String,
      required: false,
      trim: true,
      default: "",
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
