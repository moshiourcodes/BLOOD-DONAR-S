import express from "express";

import { requireAuth } from "../../middlewares/requireAuth.js";
import { FundingController } from "./funding.controller.js";

const router = express.Router();

// Private funding workspace: any authenticated (active) user.
router.get("/", requireAuth, FundingController.getAll);
router.post("/", requireAuth, FundingController.create);

export const FundingRoutes = router;
