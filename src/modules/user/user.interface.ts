import type { Types } from "mongoose";

/** Blood groups accepted by registration, profile and search (PDF p.3). */
export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

/** Exactly three roles per docs/requirements.md §6. */
export const USER_ROLES = ["donor", "volunteer", "admin"] as const;
export const USER_STATUSES = ["active", "blocked"] as const;
export const NORMAL_ROLES = ["donor", "volunteer"] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type NormalRole = (typeof NORMAL_ROLES)[number];

export const isNormalRole = (role: string): role is NormalRole =>
  (NORMAL_ROLES as readonly string[]).includes(role);

/**
 * Shape of a document in the single shared `user` collection.
 *
 * Better Auth's MongoDB adapter owns this collection; the fields below mirror
 * its physical document so Mongoose and the adapter can safely share it.
 * Better Auth hashes passwords into the separate `account` collection, so no
 * password field is declared here.
 */
export interface IUser {
  _id?: Types.ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  /** Better Auth's `image` field, mapped with `user.fields.image = "avatar"`. */
  avatar?: string | null;
  role: UserRole;
  /** Original donor/volunteer role preserved while `role` is admin. */
  baseRole?: NormalRole;
  status: UserStatus;
  bloodGroup?: BloodGroup;
  district?: string;
  upazila?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
