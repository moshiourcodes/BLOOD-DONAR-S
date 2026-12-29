import type { Types } from "mongoose";

import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import {
  validateDonorRegistration,
  type DonorRegistrationInput,
} from "../donor/donor.validation.js";
import type {
  DonorSubmissionListResponse,
  DonorSubmissionResponse,
  IDonorSubmission,
} from "./donorSubmission.interface.js";
import { DonorSubmission } from "./donorSubmission.model.js";

type StoredSubmission = IDonorSubmission & { _id: Types.ObjectId };

const assertDonor = (actor: AuthenticatedUser): void => {
  if (actor.role !== "donor") {
    throw new AppError("Only donors can submit donation availability", 403);
  }
  if (actor.status !== "active") {
    throw new AppError("Blocked accounts cannot submit donation availability", 403);
  }
};

const toResponse = (doc: StoredSubmission): DonorSubmissionResponse => ({
  id: String(doc._id),
  userId: String(doc.userId),
  donorName: doc.donorName,
  donorEmail: doc.donorEmail,
  phone: doc.phone,
  bloodGroup: doc.bloodGroup,
  ...(doc.gender ? { gender: doc.gender } : {}),
  district: doc.district,
  upazila: doc.upazila,
  donorInformation: doc.donorInformation ?? "",
  donationDate: doc.donationDate ?? null,
  submissionDate: doc.submissionDate,
  donationStatus: doc.donationStatus,
  createdAt: doc.createdAt ?? doc.submissionDate,
  updatedAt: doc.updatedAt ?? doc.submissionDate,
});

/**
 * Always inserts a NEW individual submission document. Never upserts or
 * overwrites a previous submission from the same donor.
 * User ID and email come only from the verified authentication context.
 */
const createSubmission = async (
  actor: AuthenticatedUser,
  body: unknown,
): Promise<DonorSubmissionResponse> => {
  assertDonor(actor);
  const input: DonorRegistrationInput = validateDonorRegistration(body);

  const created = await DonorSubmission.create({
    ...input,
    donorName: input.name,
    userId: actor.id,
    donorEmail: actor.email,
    submissionDate: new Date(),
    donationStatus: "pending",
  });
  const doc = await DonorSubmission.findById(created._id).lean<StoredSubmission>();
  if (!doc) throw new AppError("Unable to load donor submission", 500);
  return toResponse(doc);
};

/** Only submissions owned by the authenticated donor, newest first. */
const getMySubmissions = async (
  actor: AuthenticatedUser,
  query: { page: number; limit: number },
): Promise<DonorSubmissionListResponse> => {
  assertDonor(actor);
  const filter = { userId: actor.id };
  const [docs, total] = await Promise.all([
    DonorSubmission.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<StoredSubmission[]>(),
    DonorSubmission.countDocuments(filter),
  ]);

  return {
    submissions: docs.map(toResponse),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const DonorSubmissionService = {
  createSubmission,
  getMySubmissions,
};
