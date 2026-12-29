import type { Request, RequestHandler, Response } from "express";

import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { DonorSubmissionService } from "./donorSubmission.service.js";
import { parseSubmissionListQuery } from "./donorSubmission.validation.js";

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const create = handle(async (req, res) => {
  const actor = req.authUser;
  if (!actor) throw new AppError("Unauthorized", 401);
  const result = await DonorSubmissionService.createSubmission(actor, req.body);
  sendSuccess(res, "Donor submission created successfully", result, 201);
});

const mySubmissions = handle(async (req, res) => {
  const actor = req.authUser;
  if (!actor) throw new AppError("Unauthorized", 401);
  const query = parseSubmissionListQuery(req.query);
  const result = await DonorSubmissionService.getMySubmissions(actor, query);
  sendSuccess(res, "My donor submissions retrieved successfully", result);
});

export const DonorSubmissionController = {
  create,
  mySubmissions,
};
