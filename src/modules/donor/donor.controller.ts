import { NextFunction, Request, Response } from "express";
import { DonorService } from "./donor.service.js";

const getAllDonors=(req:Request, res:Response, next:NextFunction) => {

  try {
    res.status(200).json({
    success: true,
    message: 'All donors retrieved successfully',
    data: DonorService.getAllDonors(),
  });
  } catch (error) {
    next(error);
  }  
};

export const DonorController = {
  getAllDonors,
};