import mongoose, { Schema } from "mongoose";

import {
  BLOOD_GROUPS,
  NORMAL_ROLES,
  USER_ROLES,
  USER_STATUSES,
  type IUser,
} from "./user.interface.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Mongoose view of the Better Auth-managed `user` collection.
 *
 * Compatibility notes:
 * - The adapter defaults to `usePlural: false`, so the physical collection is
 *   `user` (singular), not Mongoose's default `users`.
 * - The adapter stores the primary key as an ObjectId in `_id`; Mongoose's
 *   default ObjectId `_id` is therefore left unchanged.
 * - `avatar` is the physical column for Better Auth's `image` field.
 * - Passwords are never stored here: Better Auth keeps salted hashes in `account`.
 */
const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_PATTERN, "Invalid email format"],
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    avatar: {
      type: String,
      default: null,
    },

    role: {
      type: String,
      enum: USER_ROLES,
      default: "donor",
      required: true,
      index: true,
    },

    baseRole: {
      type: String,
      enum: NORMAL_ROLES,
      required: false,
    },

    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
      required: true,
      index: true,
    },

    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: false,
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
  },
  {
    timestamps: true,
    collection: "user",
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

/** Better Auth exposes the primary key to clients as a string `id`. */
userSchema.virtual("id").get(function () {
  return String(this._id);
});

export const User = mongoose.model<IUser>("User", userSchema);
