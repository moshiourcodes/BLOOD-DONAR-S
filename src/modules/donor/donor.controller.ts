
import { NextFunction, Request, Response } from "express";

import { sendError } from "../../utils/apiResponse.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/AppError.js";
import { DonorService } from "./donor.service.js";
import { validateDonorRegistration } from "./donor.validation.js";

const getAllDonors = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await DonorService.getAllDonors();

    res.status(200).json({
      success: true,
      message: "All donors retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const createDonor = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const actor = req.authUser;
    if (!actor) throw new AppError("Unauthorized", 401);
    const input = validateDonorRegistration(req.body);
    const result = await DonorService.registerDonorForUser(actor, input);

    res.status(201).json({
      success: true,
      message: "Donor created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


const getDonorById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {


  try {

    const {id} = req.params as {id:string};
    const result = await DonorService.getDonorById(id);

    res.status(200).json({
      success: true,
      message: "Donor retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      sendError(res, 401, "Unauthorized");
      return;
    }

    const donor = await DonorService.getDonorProfileForUser(authUser.id);

    sendSuccess(res, "Donor profile retrieved successfully", {
      id: String(donor._id),
      userId: String(donor.userId),
      name: donor.name,
      email: authUser.email,
      bloodGroup: donor.bloodGroup ?? null,
      district: donor.district ?? null,
      upazila: donor.upazila ?? null,
      donorLocation: donor.donorLocation ?? null,
      donorInformation: donor.donorInformation ?? "",
      role: authUser.role,
    });
  } catch (error) {
    next(error);
  }
};

const getMyRegistration = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      sendError(res, 401, "Unauthorized");
      return;
    }

    const registration = await DonorService.getDonorRegistrationForUser(authUser.id);
    sendSuccess(res, "Donor registration retrieved successfully", registration);
  } catch (error) {
    next(error);
  }
};

export const DonorController = {
  getAllDonors,
  createDonor,
  getDonorById,
  getMyProfile,
  getMyRegistration,
};
