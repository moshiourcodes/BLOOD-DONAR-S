import type { Types } from "mongoose";

import type { BloodGroup } from "../user/user.interface.js";

/** Exact donation request statuses from the assignment (PDF p.4). */
export const DONATION_REQUEST_STATUSES = [
  "pending",
  "inprogress",
  "done",
  "canceled",
] as const;

export type DonationRequestStatus = (typeof DONATION_REQUEST_STATUSES)[number];

/**
 * Shape of a document in the `donationrequests` collection (requirements §19).
 *
 * Requester identity is always derived from the verified JWT's database user;
 * `donorName`/`donorEmail` are populated only when a donor accepts the request.
 */
export interface IDonationRequest {
  _id?: Types.ObjectId;
  requesterId: Types.ObjectId | string;
  /** Legacy ownership aliases, tolerated when reading older records. */
  userId?: Types.ObjectId | string;
  donorId?: Types.ObjectId | string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
  status: DonationRequestStatus;
  /** Verified responding donor identity (set atomically on acceptance). */
  respondingDonorId?: Types.ObjectId | string;
  respondingDonorName?: string;
  respondingDonorEmail?: string;
  respondingDonorPhone?: string;
  respondedAt?: Date;
  completedAt?: Date;
  /** Legacy display fields, kept in sync for existing UI. */
  donorName?: string;
  donorEmail?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Fields a donor or admin may supply when creating a request. */
export interface CreateDonationRequestInput {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
}

export type UpdateDonationRequestInput = Partial<CreateDonationRequestInput>;

/** Public pending-request listing projection (requirements §13). */
export interface PublicDonationRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
  status: DonationRequestStatus;
  createdAt?: Date;
}

/** Private details projection (requirements §9.1, §14). */
export interface PrivateDonationRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
  status: DonationRequestStatus;
  donorName?: string;
  donorEmail?: string;
  respondingDonorId?: string;
  respondingDonorName?: string;
  respondingDonorEmail?: string;
  respondingDonorPhone?: string;
  respondedAt?: Date;
  completedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedRequests<T> {
  requests: T[];
  pagination: PaginationMeta;
}
