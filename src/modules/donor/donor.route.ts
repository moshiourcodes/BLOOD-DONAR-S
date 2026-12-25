import express from "express";

import { requireDonor } from "../../middlewares/requireRole.js";
import { DonorController } from "./donor.controller.js";

const router = express.Router();

// Authenticated donor's own profile from MongoDB `donors` (before /donors/:id)
router.get("/donors/me", requireDonor, DonorController.getMyProfile);

// Get all donors
router.get("/donors", DonorController.getAllDonors);

// Create a new donor
router.post("/donors", DonorController.createDonor);

// Get a single donor by ID
router.get("/donors/:id", DonorController.getDonorById);

export const DonorRoutes = router;
