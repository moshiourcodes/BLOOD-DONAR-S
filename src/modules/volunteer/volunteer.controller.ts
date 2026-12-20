import { NextFunction, Request, Response } from "express";
import {
  CreateVolunteerPayload,
  UpdateVolunteerPayload,
  VolunteerService,
} from "./volunteer.service.js";

const createVolunteer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await VolunteerService.createVolunteer(
      req.body as CreateVolunteerPayload,
    );

    res.status(201).json({
      success: true,
      message: "Volunteer created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getAllVolunteers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await VolunteerService.getAllVolunteers();

    res.status(200).json({
      success: true,
      message: "All volunteers retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getVolunteerById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params as { id: string };
    const result = await VolunteerService.getVolunteerById(id);

    res.status(200).json({
      success: true,
      message: "Volunteer retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateVolunteer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params as { id: string };
    const result = await VolunteerService.updateVolunteer(
      id,
      req.body as UpdateVolunteerPayload,
    );

    res.status(200).json({
      success: true,
      message: "Volunteer updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const deleteVolunteer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params as { id: string };
    const result = await VolunteerService.deleteVolunteer(id);

    res.status(200).json({
      success: true,
      message: "Volunteer deleted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const VolunteerController = {
  createVolunteer,
  getAllVolunteers,
  getVolunteerById,
  updateVolunteer,
  deleteVolunteer,
};
