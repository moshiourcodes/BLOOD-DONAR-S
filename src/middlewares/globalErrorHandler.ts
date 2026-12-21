import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

import { AppError } from "../utils/AppError.js";
import { sendError } from "../utils/apiResponse.js";

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

const isBadJsonError = (error: unknown): boolean =>
  error instanceof SyntaxError &&
  "status" in error &&
  (error as { status?: unknown }).status === 400;

/**
 * Centralized error handler. Internal details are logged on the server only;
 * clients always receive a safe, consistent JSON envelope.
 */
const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const details = err instanceof Error ? (err.stack ?? err.message) : String(err);
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}: ${details}`);

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message);
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    sendError(res, 400, "Invalid request data");
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(res, 400, "Invalid resource identifier");
    return;
  }

  if (isDuplicateKeyError(err)) {
    sendError(res, 409, "Resource already exists");
    return;
  }

  if (isBadJsonError(err)) {
    sendError(res, 400, "Invalid JSON payload");
    return;
  }

  sendError(res, 500, "Internal Server Error");
};

export default globalErrorHandler;
