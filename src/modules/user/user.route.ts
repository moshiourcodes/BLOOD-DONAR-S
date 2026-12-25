import express from "express";

import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireAdmin } from "../../middlewares/requireRole.js";
import { UserController } from "./user.controller.js";

const router = express.Router();

// Authenticated user's own profile on the shared Better Auth `user` collection.
router.get("/me", requireAuth, UserController.getMe);
router.patch("/me", requireAuth, UserController.updateMe);

// Admin-only user management.
router.get("/", requireAdmin, UserController.list);
router.patch("/:id/status", requireAdmin, UserController.updateStatus);
router.patch("/:id/role", requireAdmin, UserController.updateRole);

export const UserRoutes = router;
