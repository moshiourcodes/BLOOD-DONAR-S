import express from "express";

import { requireDonor } from "../../middlewares/requireRole.js";
import { DonorSubmissionController } from "./donorSubmission.controller.js";

const router = express.Router();

// Individual donor donation submissions from the public "Become a Blood Donor" form.
router.post("/", requireDonor, DonorSubmissionController.create);
router.get("/my-submissions", requireDonor, DonorSubmissionController.mySubmissions);

export const DonorSubmissionRoutes = router;
