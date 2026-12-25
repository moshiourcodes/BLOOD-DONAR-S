import type { Types } from "mongoose";

// export interface IDonor {
//   [x: string]: unknown;
//   name: string;
//   donarLocation: string;
//   bloodGroup: string;
//   donationDate: Date;
//   donationStatus: "pending" | "inprogress" | "done" | "canceled";
//   donorInformation: string;
//   editButton?: boolean;
//   deleteButton?: boolean;
//   viewButton?: boolean;
//   createdAt?: Date;
//   updatedAt?: Date;
// }







export const DONOR_GENDERS = ["male", "female", "other"] as const;
export type DonorGender = (typeof DONOR_GENDERS)[number];

export const DONOR_BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;
export type DonorBloodGroup = (typeof DONOR_BLOOD_GROUPS)[number];

/** Matches the frontend registration form's Bangladesh phone rule. */
export const DONOR_PHONE_PATTERN = /^01[3-9]\d{8}$/;

export interface IDonor {
  /** Link to the authenticated Better Auth user in the `user` collection. */
  userId?: Types.ObjectId | string;
  name: string;
  /** Required by the donor registration forms; optional for auto-created profiles. */
  phone?: string;
  bloodGroup?: DonorBloodGroup;
  gender?: DonorGender;
  district?: string;
  upazila?: string;
  /** Legacy location field; derived from upazila + district when omitted. */
  donorLocation?: string;
  donationDate?: Date;
  donationStatus?: "pending" | "inprogress" | "done" | "canceled";
  donorInformation?: string;
  editButton?: boolean;
  deleteButton?: boolean;
  viewButton?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
