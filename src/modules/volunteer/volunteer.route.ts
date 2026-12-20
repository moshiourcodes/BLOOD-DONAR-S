import express from "express";
import { VolunteerController } from "./volunteer.controller.js";

const router = express.Router();

// Create a new volunteer
router.post("/", VolunteerController.createVolunteer);

// Get all volunteers
router.get("/", VolunteerController.getAllVolunteers);

// Get a single volunteer by ID
router.get("/:id", VolunteerController.getVolunteerById);

// Update a volunteer by ID
router.patch("/:id", VolunteerController.updateVolunteer);

// Delete a volunteer by ID
router.delete("/:id", VolunteerController.deleteVolunteer);

export const VolunteerRoutes = router;
