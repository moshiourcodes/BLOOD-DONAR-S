import express, { type RequestHandler } from "express";

import { requireAuth } from "../../middlewares/requireAuth.js";
import { FundingController } from "./funding.controller.js";

const router = express.Router();

/** Attach the verified user only when a Bearer token is supplied. */
const attachOptionalAuth: RequestHandler = (req, res, next) => {
  if (!req.headers.authorization) {
    next();
    return;
  }
  void requireAuth(req, res, (error?: unknown) => {
    if (error) {
      next(error);
      return;
    }
    next();
  });
};

// Shared successful contributions and total (public + all dashboard roles).
router.get("/", FundingController.getAll);
router.get("/my-funding", requireAuth, FundingController.getMyFunding);
router.get("/session/:sessionId", FundingController.getSessionStatus);

// One shared Stripe Checkout flow for public and authenticated contributors.
router.post("/checkout-session", attachOptionalAuth, FundingController.createCheckoutSession);
router.post("/", attachOptionalAuth, FundingController.createCheckoutSession);

export const FundingRoutes = router;
