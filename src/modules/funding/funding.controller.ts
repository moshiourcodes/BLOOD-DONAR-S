import type { Request, RequestHandler, Response } from "express";

import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { FundingService } from "./funding.service.js";
import { validateCreateFundingPayload } from "./funding.validation.js";

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const getAll = handle(async (_req, res) => {
  const result = await FundingService.getAllFunding();
  sendSuccess(res, "Funding records retrieved successfully", result);
});

const create = handle(async (req, res) => {
  const actor = req.authUser;
  if (!actor) throw new AppError("Unauthorized", 401);
  const input = validateCreateFundingPayload(req.body);
  const result = await FundingService.createFunding(actor, input);
  sendSuccess(res, "Contribution recorded successfully", result, 201);
});

export const FundingController = {
  getAll,
  create,
};
