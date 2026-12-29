import type { Types } from "mongoose";

import type {
  DonorBloodGroup,
  DonorGender,
} from "../donor/donor.interface.js";
import type { DonationRequestStatus } from "../donationRequest/donationRequest.interface.js";

/**
 * An individual donor donation submission created by the public
 * "Become a Blood Donor" form. Distinct from donor profiles (`donors`) and
 * recipient blood requests (`donationrequests`).
 */
export interface IDonorSubmission {
  _id?: Types.ObjectId;
  /** Verified Better Auth user ID from the JWT — never from the request body. */
  userId: Types.ObjectId | string;
  /** Verified email of the authenticated donor. */
  donorEmail: string;
  donorName: string;
  phone: string;
  bloodGroup: DonorBloodGroup;
  gender?: DonorGender;
  district: string;
  upazila: string;
  donorInformation?: string;
  /** Optional last donation date supplied by the form. */
  donationDate?: Date;
  submissionDate: Date;
  donationStatus: DonationRequestStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DonorSubmissionResponse {
  id: string;
  userId: string;
  donorName: string;
  donorEmail: string;
  phone: string;
  bloodGroup: DonorBloodGroup;
  gender?: DonorGender;
  district: string;
  upazila: string;
  donorInformation: string;
  donationDate: Date | null;
  submissionDate: Date;
  donationStatus: DonationRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface DonorSubmissionListResponse {
  submissions: DonorSubmissionResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
