import type { Response } from "express";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

/** Send the standard success envelope used by the existing controllers. */
export const sendSuccess = <T>(
  res: Response,
  message: string,
  data?: T,
  statusCode = 200,
): Response => {
  const body: ApiResponse<T> =
    data === undefined
      ? { success: true, message }
      : { success: true, message, data };

  return res.status(statusCode).json(body);
};

/** Send the standard error envelope without exposing internal details. */
export const sendError = (
  res: Response,
  statusCode: number,
  message: string,
): Response => res.status(statusCode).json({ success: false, message });
