import express from "express";
import { AdminController } from "./admin.controller.js";

const router = express.Router();

// Create a new admin
router.post("/", AdminController.createAdmin);

// Get all admins
router.get("/", AdminController.getAllAdmins);

// Get a single admin by ID
router.get("/:id", AdminController.getAdminById);

// Update an admin by ID
router.patch("/:id", AdminController.updateAdmin);

// Delete an admin by ID
router.delete("/:id", AdminController.deleteAdmin);

export const AdminRoutes = router;
