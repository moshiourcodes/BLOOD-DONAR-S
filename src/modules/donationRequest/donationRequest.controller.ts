import type { Request, RequestHandler, Response } from "express";

import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { DonationRequestService } from "./donationRequest.service.js";
import {
  parseListQuery,
  validateCreatePayload,
  validateObjectId,
  validateStatusPayload,
  validateUpdatePayload,
} from "./donationRequest.validation.js";

/** Narrow the optional Express request user without re-performing auth. */
const authenticatedUser = (req: Request): AuthenticatedUser => {
  const user = req.authUser;
  if (!user) {
    throw new AppError("Unauthorized", 401);
  }
  return user;
};

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const list = handle(async (req, res) => {
  const query = parseListQuery(req.query);
  const actor = req.authUser;

  if (actor && (actor.role === "admin" || actor.role === "volunteer")) {
    const result = await DonationRequestService.listAllRequests(query);
    sendSuccess(res, "Donation requests retrieved successfully", result);
    return;
  }

  const result = await DonationRequestService.listPublicRequests(query);
  sendSuccess(res, "Public donation requests retrieved successfully", result);
});

const create = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const input = validateCreatePayload(req.body);
  const result = await DonationRequestService.createRequest(actor, input);
  sendSuccess(res, "Donation request created successfully", result, 201);
});

const myRequests = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const query = parseListQuery(req.query);
  const result = await DonationRequestService.listOwnRequests(actor, query);
  sendSuccess(res, "My donation requests retrieved successfully", result);
});

const getById = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const id = validateObjectId(String(req.params.id));
  const result = await DonationRequestService.getRequestById(id, actor);
  sendSuccess(res, "Donation request retrieved successfully", result);
});

const getStatus = handle(async (req, res) => {
  const id = validateObjectId(String(req.params.id));
  const result = await DonationRequestService.getRequestStatus(id);
  sendSuccess(res, "Donation request status retrieved successfully", result);
});

const update = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const id = validateObjectId(String(req.params.id));
  const input = validateUpdatePayload(req.body);
  const result = await DonationRequestService.updateRequest(id, actor, input);
  sendSuccess(res, "Donation request updated successfully", result);
});

const remove = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const id = validateObjectId(String(req.params.id));
  await DonationRequestService.deleteRequest(id, actor);
  sendSuccess(res, "Donation request deleted successfully");
});

const donate = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const id = validateObjectId(String(req.params.id));
  const result = await DonationRequestService.acceptRequest(id, actor);
  sendSuccess(res, "Donation accepted successfully", result);
});

const updateStatus = handle(async (req, res) => {
  const actor = authenticatedUser(req);
  const id = validateObjectId(String(req.params.id));
  const status = validateStatusPayload(req.body);
  const result = await DonationRequestService.updateRequestStatus(
    id,
    actor,
    status,
  );
  sendSuccess(res, "Donation status updated successfully", result);
});

export const DonationRequestController = {
  list,
  create,
  myRequests,
  getById,
  getStatus,
  update,
  remove,
  donate,
  respond: donate,
  updateStatus,
};
