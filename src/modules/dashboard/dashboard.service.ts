import type { Types } from "mongoose";

import type { AuthenticatedUser } from "../../types/auth.js";
import { DonationRequest } from "../donationRequest/donationRequest.model.js";
import type {
  DonationRequestStatus,
  IDonationRequest,
  PrivateDonationRequest,
} from "../donationRequest/donationRequest.interface.js";
import { FundingService } from "../funding/funding.service.js";
import { User } from "../user/user.model.js";

type StoredRequest = IDonationRequest & { _id: Types.ObjectId };

const toRequestResponse = (
  doc: StoredRequest,
): PrivateDonationRequest => {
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

/**
 * Role-aware dashboard statistics from real MongoDB collections.
 * Donors receive their own recent requests only; admin/volunteer receive
 * community-wide counts and latest requests.
 */
const getOverview = async (actor: AuthenticatedUser) => {
  const isDonor = actor.role === "donor";
  const requestFilter = isDonor ? { requesterId: actor.id } : {};

  const [
    totalUsers,
    totalDonors,
    totalVolunteers,
    totalAdmins,
    totalFunding,
    totalDonationRequests,
    pendingRequests,
    inprogressRequests,
    doneRequests,
    recentDocs,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: "donor" }),
    User.countDocuments({ role: "volunteer" }),
    User.countDocuments({ role: "admin" }),
    FundingService.getTotalFunding(),
    DonationRequest.countDocuments(requestFilter),
    DonationRequest.countDocuments({ ...requestFilter, status: "pending" as DonationRequestStatus }),
    DonationRequest.countDocuments({ ...requestFilter, status: "inprogress" as DonationRequestStatus }),
    DonationRequest.countDocuments({ ...requestFilter, status: "done" as DonationRequestStatus }),
    DonationRequest.find(requestFilter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(isDonor ? 3 : 5)
      .lean<StoredRequest[]>(),
  ]);

  return {
    totalUsers,
    totalDonors,
    totalVolunteers,
    totalAdmins,
    totalFunding,
    totalDonationRequests,
    pendingRequests,
    inprogressRequests,
    doneRequests,
    recentRequests: recentDocs.map(toRequestResponse),
  };
};

export const DashboardService = {
  getOverview,
};
