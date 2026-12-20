import express from "express";
import { DonorController } from "./donor.controller.js";

const router = express.Router();

// Get all donors
router.get("/donors", DonorController.getAllDonors);

// Create a new donor
router.post("/donors", DonorController.createDonor);

// Get a single donor by ID
router.get("/donors/:id", DonorController.getDonorById);

export const DonorRoutes = router;
