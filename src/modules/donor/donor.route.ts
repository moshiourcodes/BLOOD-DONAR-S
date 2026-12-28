import express from "express";

import { requireDonor } from "../../middlewares/requireRole.js";
import { DonorController } from "./donor.controller.js";

const router = express.Router();

// Authenticated donor's own profile and registration (before /donors/:id)
router.get("/donors/me", requireDonor, DonorController.getMyProfile);
router.get("/donors/my-registration", requireDonor, DonorController.getMyRegistration);

// Get all donors
router.get("/donors", DonorController.getAllDonors);

// Logged-in donor registration (idempotent, linked to Better Auth user ID)
router.post("/donors", requireDonor, DonorController.createDonor);

// Get a single donor by ID
router.get("/donors/:id", DonorController.getDonorById);

export const DonorRoutes = router;
