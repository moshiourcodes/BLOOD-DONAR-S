import express from "express";

import { requireAuth } from "../../middlewares/requireAuth.js";
import { DashboardController } from "./dashboard.controller.js";

const router = express.Router();

router.get("/overview", requireAuth, DashboardController.getOverview);

export const DashboardRoutes = router;
