import type { Request, RequestHandler, Response } from "express";

import { sendSuccess } from "../../utils/apiResponse.js";
import { BloodRequestService } from "./bloodRequest.service.js";
import {
  validateCreatePayload,
  validateObjectId,
} from "./bloodRequest.validation.js";

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const create = handle(async (req, res) => {
  const input = validateCreatePayload(req.body);
  const result = await BloodRequestService.createBloodRequest(input);
  sendSuccess(res, "Blood request created successfully", result, 201);
});

const getAll = handle(async (_req, res) => {
  const result = await BloodRequestService.getAllBloodRequests();
  sendSuccess(res, "Blood requests retrieved successfully", result);
});

const getById = handle(async (req, res) => {
  const id = validateObjectId(String(req.params.id));
  const result = await BloodRequestService.getBloodRequestById(id);
  sendSuccess(res, "Blood request retrieved successfully", result);
});

export const BloodRequestController = {
  create,
  getAll,
  getById,
};
