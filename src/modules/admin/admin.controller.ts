// import { NextFunction, Request, Response } from "express";
// import {
//   CreateAdminPayload,
//   UpdateAdminPayload,
//   AdminService,
// } from "./admin.service.js";

// const createAdmin = async (
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ) => {
//   try {
//     const result = await AdminService.createAdmin(req.body as CreateAdminPayload);

//     res.status(201).json({
//       success: true,
//       message: "Admin created successfully",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const getAllAdmins = async (
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ) => {
//   try {
//     const result = await AdminService.getAllAdmins();

//     res.status(200).json({
//       success: true,
//       message: "All admins retrieved successfully",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const getAdminById = async (
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ) => {
//   try {
//     const { id } = req.params as { id: string };
//     const result = await AdminService.getAdminById(id);

//     res.status(200).json({
//       success: true,
//       message: "Admin retrieved successfully",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const updateAdmin = async (
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ) => {
//   try {
//     const { id } = req.params as { id: string };
//     const result = await AdminService.updateAdmin(
//       id,
//       req.body as UpdateAdminPayload,
//     );

//     res.status(200).json({
//       success: true,
//       message: "Admin updated successfully",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const deleteAdmin = async (
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ) => {
//   try {
//     const { id } = req.params as { id: string };
//     const result = await AdminService.deleteAdmin(id);

//     res.status(200).json({
//       success: true,
//       message: "Admin deleted successfully",
//       data: result,
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// export const AdminController = {
//   createAdmin,
//   getAllAdmins,
//   getAdminById,
//   updateAdmin,
//   deleteAdmin,
// };
