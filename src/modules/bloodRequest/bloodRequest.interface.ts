import type { Types } from "mongoose";

import type { BloodGroup } from "../user/user.interface.js";

/** Exact values offered by the Request Blood form. */
export const BLOOD_REQUEST_GENDERS = ["Male", "Female", "Other"] as const;
export type BloodRequestGender = (typeof BLOOD_REQUEST_GENDERS)[number];

export const BLOOD_REQUEST_PATIENT_TYPES = [
  "General Patient",
  "Accident Patient",
  "Surgery Patient",
  "Pregnant Patient",
  "Thalassemia Patient",
  "Other",
] as const;
export type BloodRequestPatientType =
  (typeof BLOOD_REQUEST_PATIENT_TYPES)[number];

export const BLOOD_REQUEST_URGENCIES = [
  "Emergency",
  "Urgent",
  "Normal",
] as const;
export type BloodRequestUrgency = (typeof BLOOD_REQUEST_URGENCIES)[number];

/** Same status vocabulary used across the project's request workflows. */
export const BLOOD_REQUEST_STATUSES = [
  "pending",
  "inprogress",
  "done",
  "canceled",
] as const;
export type BloodRequestStatus = (typeof BLOOD_REQUEST_STATUSES)[number];

/**
 * Document in the `bloodrequests` collection. Completely separate from the
 * `donors` collection: submitting a blood request never creates a donor.
 */
export interface IBloodRequest {
  _id?: Types.ObjectId;
  patientName: string;
  patientAge: number;
  gender: BloodRequestGender;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  patientType: BloodRequestPatientType;
  hospitalName: string;
  location: string;
  /** Calendar date in YYYY-MM-DD format. */
  requiredDate: string;
  urgency: BloodRequestUrgency;
  additionalInformation?: string;
  status: BloodRequestStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateBloodRequestInput {
  patientName: string;
  patientAge: number;
  gender: BloodRequestGender;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  patientType: BloodRequestPatientType;
  hospitalName: string;
  location: string;
  requiredDate: string;
  urgency: BloodRequestUrgency;
  additionalInformation?: string;
}
