import { Router, type RequestHandler } from "express";

import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireDonor, requireRole } from "../../middlewares/requireRole.js";
import { USER_ROLES } from "../user/user.interface.js";
import { DonationRequestController } from "./donationRequest.controller.js";

const [DONOR, , ADMIN] = USER_ROLES;
const router = Router();

/**
 * Reuse the existing JWT guard on the public listing only when a caller sends
 * an Authorization header (so privileged roles can view all requests and filter
 * by status on the same endpoint). Anonymous callers stay public.
 */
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

// Public: pending-only sanitized listing; Admin/Volunteer: all requests.
router.get("/", attachOptionalAuth, DonationRequestController.list);

// Active Donor (and Admin with donor-equivalent privileges) creates a request.
router.post("/", requireRole(DONOR, ADMIN), DonationRequestController.create);

// Must precede `/:id` so "my-requests" is not parsed as an ObjectId.
router.get(
  "/my-requests",
  requireRole(DONOR, ADMIN),
  DonationRequestController.myRequests,
);

// Private details / status-only workflow.
router.get("/:id/status", requireAuth, DonationRequestController.getStatus);
router.get("/:id", requireAuth, DonationRequestController.getById);
router.patch("/:id/status", requireAuth, DonationRequestController.updateStatus);

// Detail edit and delete: owner (Donor) or Admin only.
router.patch("/:id", requireRole(DONOR, ADMIN), DonationRequestController.update);
router.delete("/:id", requireRole(DONOR, ADMIN), DonationRequestController.remove);

// Accept a pending request and associate the responding donor (donor participation).
router.post("/:id/respond", requireDonor, DonationRequestController.respond);
router.post("/:id/donate", requireDonor, DonationRequestController.donate);

export const DonationRequestRoutes = router;
