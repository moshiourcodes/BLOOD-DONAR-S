import type { Request, RequestHandler, Response } from "express";

import { AppError } from "../../utils/AppError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { UserService } from "./user.service.js";
import {
  parseListQuery,
  validateRoleChangePayload,
  validateUpdateProfilePayload,
  validateUserId,
  validateUserStatusPayload,
} from "./user.validation.js";

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const authenticatedId = (req: Request): string => {
  const id = req.authUser?.id;
  if (!id) throw new AppError("Unauthorized", 401);
  return id;
};

const getMe = handle(async (req, res) => {
  const result = await UserService.getMe(authenticatedId(req));
  sendSuccess(res, "Profile retrieved successfully", result);
});

const updateMe = handle(async (req, res) => {
  const input = validateUpdateProfilePayload(req.body);
  const result = await UserService.updateMe(authenticatedId(req), input);
  sendSuccess(res, "Profile updated successfully", result);
});

const list = handle(async (req, res) => {
  const result = await UserService.listUsers(parseListQuery(req.query));
  sendSuccess(res, "Users retrieved successfully", result);
});

const updateStatus = handle(async (req, res) => {
  const id = validateUserId(String(req.params.id));
  const status = validateUserStatusPayload(req.body);
  const result = await UserService.updateUserStatus(authenticatedId(req), id, status);
  sendSuccess(res, "User status updated successfully", result);
});

const updateRole = handle(async (req, res) => {
  const id = validateUserId(String(req.params.id));
  const role = validateRoleChangePayload(req.body);
  const result = await UserService.updateUserRole(authenticatedId(req), id, role);
  sendSuccess(res, "User role updated successfully", result);
});

export const UserController = {
  getMe,
  updateMe,
  list,
  updateStatus,
  updateRole,
};
