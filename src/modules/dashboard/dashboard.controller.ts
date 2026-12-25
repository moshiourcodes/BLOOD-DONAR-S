import type { Request, RequestHandler, Response } from "express";

import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { DashboardService } from "./dashboard.service.js";

const getOverview: RequestHandler = (req: Request, res: Response, next) => {
  void (async () => {
    try {
      const actor = req.authUser;
      if (!actor) throw new AppError("Unauthorized", 401);
      const result = await DashboardService.getOverview(actor);
      sendSuccess(res, "Dashboard overview retrieved successfully", result);
    } catch (error) {
      next(error);
    }
  })();
};

export const DashboardController = {
  getOverview,
};
