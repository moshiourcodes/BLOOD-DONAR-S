import type { Types } from "mongoose";

import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import {
  type CreateDonationRequestInput,
  type DonationRequestStatus,
  type IDonationRequest,
  type PaginatedRequests,
  type PrivateDonationRequest,
  type PublicDonationRequest,
  type UpdateDonationRequestInput,
} from "./donationRequest.interface.js";
import { DonationRequest } from "./donationRequest.model.js";
import type {
  ListQuery,
  TerminalDonationStatus,
} from "./donationRequest.validation.js";

type StoredRequest = IDonationRequest & { _id: Types.ObjectId };
/** The only filter shapes this service builds. */
type RequestFilter = {
  status?: DonationRequestStatus;
  requesterId?: string | Types.ObjectId;
};

const REQUEST_NOT_FOUND = "Donation request not found";

/** Public listing fields only (requirements §13). */
const toPublicResponse = (doc: StoredRequest): PublicDonationRequest => ({
  id: String(doc._id),
  recipientName: doc.recipientName,
  recipientDistrict: doc.recipientDistrict,
  recipientUpazila: doc.recipientUpazila,
  bloodGroup: doc.bloodGroup,
  donationDate: doc.donationDate,
  donationTime: doc.donationTime,
});

/**
 * Private details projection (requirements §9.1, §14).
 * Donor identity is included only while the request is `inprogress`.
 */
const toPrivateResponse = (doc: StoredRequest): PrivateDonationRequest => {
  const response: PrivateDonationRequest = {
    id: String(doc._id),
    requesterName: doc.requesterName,
    requesterEmail: doc.requesterEmail,
    recipientName: doc.recipientName,
    recipientDistrict: doc.recipientDistrict,
    recipientUpazila: doc.recipientUpazila,
    hospitalName: doc.hospitalName,
    fullAddress: doc.fullAddress,
    bloodGroup: doc.bloodGroup,
    donationDate: doc.donationDate,
    donationTime: doc.donationTime,
    requestMessage: doc.requestMessage,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };

  if (doc.status === "inprogress") {
    response.donorName = doc.donorName;
    response.donorEmail = doc.donorEmail;
  }

  return response;
};

const findByIdOrThrow = async (id: string): Promise<StoredRequest> => {
  const doc = await DonationRequest.findById(id).lean<StoredRequest>();
  if (!doc) {
    throw new AppError(REQUEST_NOT_FOUND, 404);
  }
  return doc;
};

const assertOwnerOrAdmin = (
  doc: StoredRequest,
  actor: AuthenticatedUser,
): void => {
  if (actor.role === "admin") return;
  if (String(doc.requesterId) !== actor.id) {
    throw new AppError("You can only manage your own donation requests", 403);
  }
};

const findRequests = async <T>(
  filter: RequestFilter,
  query: ListQuery,
  map: (doc: StoredRequest) => T,
): Promise<PaginatedRequests<T>> => {
  const [docs, total] = await Promise.all([
    DonationRequest.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<StoredRequest[]>(),
    DonationRequest.countDocuments(filter),
  ]);

  return {
    requests: docs.map(map),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

/** Public/anonymous listing: pending requests only, public fields only. */
const listPublicRequests = async (
  query: ListQuery,
): Promise<PaginatedRequests<PublicDonationRequest>> =>
  findRequests({ status: "pending" }, query, toPublicResponse);

/** Admin and Volunteer listing: all requests, optional status filter. */
const listAllRequests = async (
  query: ListQuery,
): Promise<PaginatedRequests<PrivateDonationRequest>> => {
  const filter: RequestFilter =
    query.status ? { status: query.status } : {};
  return findRequests(filter, query, toPrivateResponse);
};

/** Authenticated donor's (or admin's) own requests. */
const listOwnRequests = async (
  actor: AuthenticatedUser,
  query: ListQuery,
): Promise<PaginatedRequests<PrivateDonationRequest>> => {
  const filter: RequestFilter = { requesterId: actor.id };
  if (query.status) filter.status = query.status;
  return findRequests(filter, query, toPrivateResponse);
};

const getRequestById = async (
  id: string,
  actor: AuthenticatedUser,
): Promise<PrivateDonationRequest> => {
  const doc = await findByIdOrThrow(id);

  // A donor sees full details of their own request, or of a pending request
  // they may wish to donate to. Other non-pending requests remain private.
  if (actor.role === "donor" && String(doc.requesterId) !== actor.id) {
    if (doc.status !== "pending") {
      throw new AppError("You are not authorized to view this donation request", 403);
    }
  }

  return toPrivateResponse(doc);
};

/** Requester identity and status always come from the server, never req.body. */
const createRequest = async (
  actor: AuthenticatedUser,
  input: CreateDonationRequestInput,
): Promise<PrivateDonationRequest> => {
  const created = await DonationRequest.create({
    ...input,
    status: "pending",
    requesterId: actor.id,
    requesterName: actor.name,
    requesterEmail: actor.email,
  });

  return toPrivateResponse(
    await findByIdOrThrow(String(created._id)),
  );
};

/** Detail edits are allowed only while a request is still pending. */
const updateRequest = async (
  id: string,
  actor: AuthenticatedUser,
  input: UpdateDonationRequestInput,
): Promise<PrivateDonationRequest> => {
  const existing = await findByIdOrThrow(id);
  assertOwnerOrAdmin(existing, actor);

  if (existing.status !== "pending") {
    throw new AppError("Only pending donation requests can be edited", 409);
  }

  // Atomic status check avoids a concurrent donation slipping in between read
  // and write.
  const updated = await DonationRequest.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: input },
    { new: true, runValidators: true },
  ).lean<StoredRequest>();

  if (!updated) {
    throw new AppError("Only pending donation requests can be edited", 409);
  }

  return toPrivateResponse(updated);
};

/** Ownership-checked deletion, also restricted to pending requests. */
const deleteRequest = async (
  id: string,
  actor: AuthenticatedUser,
): Promise<void> => {
  const existing = await findByIdOrThrow(id);
  assertOwnerOrAdmin(existing, actor);

  if (existing.status !== "pending") {
    throw new AppError("Only pending donation requests can be deleted", 409);
  }

  const deleted = await DonationRequest.findOneAndDelete({
    _id: id,
    status: "pending",
  });
  if (!deleted) {
    throw new AppError("Only pending donation requests can be deleted", 409);
  }
};

/**
 * Accept a pending request (pending → inprogress).
 * The single conditional update guarantees only one donor can win the race.
 */
const acceptRequest = async (
  id: string,
  actor: AuthenticatedUser,
): Promise<PrivateDonationRequest> => {
  await findByIdOrThrow(id);

  const accepted = await DonationRequest.findOneAndUpdate(
    { _id: id, status: "pending" },
    {
      $set: {
        status: "inprogress",
        donorName: actor.name,
        donorEmail: actor.email,
      },
    },
    { new: true },
  ).lean<StoredRequest>();

  if (!accepted) {
    throw new AppError("Donation request is no longer pending", 409);
  }

  return toPrivateResponse(accepted);
};

/**
 * Move an in-progress request to a terminal status.
 * - Donor: own in-progress request only.
 * - Volunteer / Admin: any in-progress request, status only.
 */
const updateRequestStatus = async (
  id: string,
  actor: AuthenticatedUser,
  status: TerminalDonationStatus,
): Promise<PrivateDonationRequest> => {
  const existing = await findByIdOrThrow(id);
  // Volunteers and admins may update status on any request; donors only on
  // their own in-progress requests.
  if (actor.role === "donor") {
    assertOwnerOrAdmin(existing, actor);
  }

  if (existing.status !== "inprogress") {
    throw new AppError(
      "Only in-progress donation requests can change to done or canceled",
      409,
    );
  }

  const updated = await DonationRequest.findOneAndUpdate(
    { _id: id, status: "inprogress" },
    { $set: { status: status as DonationRequestStatus } },
    { new: true },
  ).lean<StoredRequest>();

  if (!updated) {
    throw new AppError(
      "Only in-progress donation requests can change to done or canceled",
      409,
    );
  }

  return toPrivateResponse(updated);
};

export const DonationRequestService = {
  listPublicRequests,
  listAllRequests,
  listOwnRequests,
  getRequestById,
  createRequest,
  updateRequest,
  deleteRequest,
  acceptRequest,
  updateRequestStatus,
};
