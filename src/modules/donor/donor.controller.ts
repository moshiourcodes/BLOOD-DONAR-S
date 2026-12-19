import { Request, Response } from "express";
import { DonorService } from "./donor.service.js";

const getAllDonors=(req:Request, res:Response) => {

  res.status(200).json({
    success: true,
    message: 'All donors retrieved successfully',
    data: DonorService.getAllDonors(),
  });   
};

export const DonorController = {
  getAllDonors,
};