import express from "express";

import { requireAdmin, requireVolunteer } from "../../middlewares/requireRole.js";
import { VolunteerController } from "./volunteer.controller.js";

const router = express.Router();

// Authenticated volunteer's own profile from MongoDB `volunteers` (before /:id)
router.get("/me", requireVolunteer, VolunteerController.getMyProfile);

// Only an authenticated administrator (JWT + DB role) may create volunteers.
router.post("/", requireAdmin, VolunteerController.createVolunteer);

// Get all volunteers
router.get("/", VolunteerController.getAllVolunteers);

// Get a single volunteer by ID
router.get("/:id", VolunteerController.getVolunteerById);

// Update a volunteer by ID
router.patch("/:id", VolunteerController.updateVolunteer);

// Delete a volunteer by ID
router.delete("/:id", VolunteerController.deleteVolunteer);

export const VolunteerRoutes = router;
