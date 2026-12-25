import mongoose, { Schema } from "mongoose";
import { IVolunteer } from "./volunteer.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const volunteerSchema = new Schema<IVolunteer>(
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

    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
    },

    volunteerLocation: {
      type: String,
      required: [true, "Volunteer location is required"],
      trim: true,
    },

    volunteerInformation: {
      type: String,
      required: [true, "Volunteer information is required"],
      trim: true,
    },

    volunteerStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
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

export const Volunteer = mongoose.model<IVolunteer>("Volunteer", volunteerSchema);
