// import { NextFunction, Request, Response } from "express";
// import { DonorService } from "./donor.service.js";

// const getAllDonors=(req:Request, res:Response, next:NextFunction) => {

//   try {
//     res.status(200).json({
//     success: true,
//     message: 'All donors retrieved successfully',
//     data: DonorService.getAllDonors(),
//   });
//   } catch (error) {
//     next(error);
//   }  
// };

// const createDonor= async (req:Request, res:Response, next:NextFunction) => {

//   try {

//     const result = await DonorService.createDonor(req.body);
       
//     console.log(result)



//     res.status(200).json({
//     success: true,
//     message: 'All donors retrieved successfully',
//     data: result,
//   });
//   } catch (error) {
//     next(error);
//   }  
// };


// export const DonorController = {
//   getAllDonors,
//   createDonor
// };












import { NextFunction, Request, Response } from "express";
import { DonorService } from "./donor.service.js";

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
    const result = await DonorService.createDonor(req.body);

    res.status(201).json({
      success: true,
      message: "Donor created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const DonorController = {
  getAllDonors,
  createDonor,
};
