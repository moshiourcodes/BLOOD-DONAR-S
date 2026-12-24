import { Router } from "express";

import { BloodRequestController } from "./bloodRequest.controller.js";

const router = Router();

// Any user or patient can request blood; no donor account is required.
router.post("/", BloodRequestController.create);
router.get("/", BloodRequestController.getAll);
router.get("/:id", BloodRequestController.getById);

export const BloodRequestRoutes = router;
