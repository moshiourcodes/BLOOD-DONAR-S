import mongoose, { type Types } from "mongoose";

import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import { Donor } from "../donor/donor.model.js";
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
  $or?: Array<Record<string, unknown>>;
};

const OWNERSHIP_FIELDS = ["requesterId", "userId", "donorId"] as const;

/**
 * Ownership IDs for the authenticated donor: their Better Auth user ID plus
 * the linked `donors` profile ID, if one exists. Legacy `donors.userId`
 * values stored as strings are matched alongside ObjectId values so existing
 * relationships are never silently dropped.
 */
const getOwnershipIds = async (actor: AuthenticatedUser): Promise<string[]> => {
  const ids = new Set<string>([actor.id]);
  if (mongoose.isValidObjectId(actor.id)) {
    const donors = await Donor.find({
      $expr: { $eq: [{ $toString: { $ifNull: ["$userId", ""] } }, actor.id] },
    })
      .select("_id")
      .lean();
    for (const donor of donors) ids.add(String(donor._id));
  }
  return [...ids];
};

/**
 * Match `requesterId` and legacy `userId`/`donorId` ownership fields.
 * `$expr` with `$toString` also matches legacy records whose ID fields were
 * stored as plain strings (Mongoose would otherwise cast the query to
 * ObjectId and miss them). Only `donationrequests` documents are ever queried.
 */
const ownershipCondition = (ids: string[]): Record<string, unknown> => ({
  $or: [
    ...OWNERSHIP_FIELDS.flatMap((field) =>
      ids.map((id) => ({ [field]: id })),
    ),
    ...OWNERSHIP_FIELDS.map((field) => ({
      $expr: {
        $in: [{ $toString: { $ifNull: [`$${field}`, ""] } }, ids],
      },
    })),
  ],
});

const isOwnRequest = (doc: StoredRequest, ids: string[]): boolean => {
  const documentIds = [doc.requesterId, doc.userId, doc.donorId]
    .filter((value): value is Types.ObjectId | string => value !== undefined && value !== null)
    .map(String);
  return ids.some((id) => documentIds.includes(id));
};

const REQUEST_NOT_FOUND = "Donation request not found";

/** Public pending-request fields for All Donation Requests cards and details. */
const toPublicResponse = (doc: StoredRequest): PublicDonationRequest => ({
  id: String(doc._id),
  requesterId: String(doc.requesterId ?? ""),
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
});

/**
 * Private details projection (requirements §9.1, §14).
 * Donor identity is included only while the request is `inprogress`.
 */
const toPrivateResponse = (doc: StoredRequest): PrivateDonationRequest => {
  const response: PrivateDonationRequest = {
    id: String(doc._id),
    requesterId: String(doc.requesterId ?? ""),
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

  // Responding donor identity persists once associated (inprogress → done/canceled).
  if (doc.respondingDonorId) {
    response.donorName = doc.respondingDonorName ?? doc.donorName;
    response.donorEmail = doc.respondingDonorEmail ?? doc.donorEmail;
    response.respondingDonorId = String(doc.respondingDonorId);
    response.respondingDonorName = doc.respondingDonorName;
    response.respondingDonorEmail = doc.respondingDonorEmail;
    response.respondingDonorPhone = doc.respondingDonorPhone;
    response.respondedAt = doc.respondedAt;
  }
  response.completedAt = doc.completedAt;

  return response;
};

const findByIdOrThrow = async (id: string): Promise<StoredRequest> => {
  const doc = await DonationRequest.findById(id).lean<StoredRequest>();
  if (!doc) {
    throw new AppError(REQUEST_NOT_FOUND, 404);
  }
  return doc;
};

const assertOwnerOrAdmin = async (
  doc: StoredRequest,
  actor: AuthenticatedUser,
): Promise<void> => {
  if (actor.role === "admin") return;
  if (!isOwnRequest(doc, await getOwnershipIds(actor))) {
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
  const filter: RequestFilter = ownershipCondition(await getOwnershipIds(actor));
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
  if (actor.role === "donor") {
    const ownIds = await getOwnershipIds(actor);
    if (!isOwnRequest(doc, ownIds) && doc.status !== "pending") {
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
  await assertOwnerOrAdmin(existing, actor);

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
  await assertOwnerOrAdmin(existing, actor);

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
 * Respond to a pending request (pending → inprogress) while atomically saving
 * the verified responding donor's identity. The conditional update ensures a
 * single winner under concurrent responses and blocks self-response at the DB
 * level as well as in the pre-check.
 */
const acceptRequest = async (
  id: string,
  actor: AuthenticatedUser,
): Promise<PrivateDonationRequest> => {
  const existing = await findByIdOrThrow(id);

  if (!existing.requesterId || !mongoose.isValidObjectId(String(existing.requesterId))) {
    throw new AppError("Donation request has no valid owner", 400);
  }
  const ownIds = await getOwnershipIds(actor);
  if (String(existing.requesterId) === actor.id || isOwnRequest(existing, ownIds)) {
    throw new AppError("You cannot donate to your own blood request", 403);
  }
  if (existing.status !== "pending") {
    throw new AppError("This donation request is no longer available", 409);
  }

  const donorProfile = mongoose.isValidObjectId(actor.id)
    ? await Donor.findOne({
        $expr: { $eq: [{ $toString: { $ifNull: ["$userId", ""] } }, actor.id] },
      })
        .select("phone")
        .lean<{ phone?: string }>()
    : null;

  const accepted = await DonationRequest.findOneAndUpdate(
    {
      _id: id,
      status: "pending",
      respondingDonorId: { $exists: false },
      $expr: {
        $and: OWNERSHIP_FIELDS.map((field) => ({
          $not: { $in: [{ $toString: { $ifNull: [`$${field}`, ""] } }, ownIds] },
        })),
      },
    },
    {
      $set: {
        status: "inprogress",
        respondingDonorId: new mongoose.Types.ObjectId(actor.id),
        respondingDonorName: actor.name,
        respondingDonorEmail: actor.email,
        ...(donorProfile?.phone ? { respondingDonorPhone: donorProfile.phone } : {}),
        respondedAt: new Date(),
        // Keep legacy display fields in sync for existing tables/details UI.
        donorName: actor.name,
        donorEmail: actor.email,
      },
    },
    { new: true, runValidators: true },
  ).lean<StoredRequest>();

  if (!accepted) {
    throw new AppError("This donation request is no longer available", 409);
  }

  return toPrivateResponse(accepted);
};

/**
 * Move a request to a terminal status.
 * - Done: only `inprogress` with a verified responding donor; preserves their identity.
 * - Canceled: `pending` or `inprogress` (owner or admin/volunteer).
 * - Donor: own requests only; volunteer/admin: platform requests.
 * All transitions use atomic conditional updates to prevent races.
 */
const updateRequestStatus = async (
  id: string,
  actor: AuthenticatedUser,
  status: TerminalDonationStatus,
): Promise<PrivateDonationRequest> => {
  const existing = await findByIdOrThrow(id);
  if (actor.role === "donor") {
    await assertOwnerOrAdmin(existing, actor);
  }

  let filter: Record<string, unknown>;
  let set: Record<string, unknown>;

  if (status === "done") {
    if (existing.status !== "inprogress" || !existing.respondingDonorId) {
      throw new AppError(
        "Only in-progress donation requests with a responding donor can be marked done",
        409,
      );
    }
    filter = {
      _id: id,
      status: "inprogress",
      respondingDonorId: { $exists: true },
    };
    set = { status: "done", completedAt: new Date() };
  } else {
    if (existing.status !== "pending" && existing.status !== "inprogress") {
      throw new AppError(
        "Only pending or in-progress donation requests can be canceled",
        409,
      );
    }
    filter = { _id: id, status: { $in: ["pending", "inprogress"] } };
    set = { status: "canceled" };
  }

  const updated = await DonationRequest.findOneAndUpdate(
    filter,
    { $set: set },
    { new: true },
  ).lean<StoredRequest>();

  if (!updated) {
    throw new AppError("Donation request status changed; please refresh", 409);
  }

  return toPrivateResponse(updated);
};

/** Status-only lookup (no private requester/donor details) for conflict refresh. */
const getRequestStatus = async (
  id: string,
): Promise<{ id: string; status: DonationRequestStatus }> => {
  const doc = await findByIdOrThrow(id);
  return { id: String(doc._id), status: doc.status };
};

export const DonationRequestService = {
  listPublicRequests,
  listAllRequests,
  listOwnRequests,
  getRequestById,
  getRequestStatus,
  createRequest,
  updateRequest,
  deleteRequest,
  acceptRequest,
  updateRequestStatus,
};
