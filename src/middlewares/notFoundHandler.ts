import type { Request, Response } from "express";

import { sendError } from "../utils/apiResponse.js";

/** Handles requests that did not match any registered route. */
const notFoundHandler = (_req: Request, res: Response): void => {
  sendError(res, 404, "Route not found");
};

export default notFoundHandler;
