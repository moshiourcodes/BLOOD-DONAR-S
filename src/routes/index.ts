import { Router } from "express";
import { DonorRoutes } from "../modules/donor/donor.route.js";
import { VolunteerRoutes } from "../modules/volunteer/volunteer.route.js";
import { AdminRoutes } from "../modules/admin/admin.route.js";
import { DonationRequestRoutes } from "../modules/donationRequest/donationRequest.route.js";
import { BloodRequestRoutes } from "../modules/bloodRequest/bloodRequest.route.js";
import { UserRoutes } from "../modules/user/user.route.js";
import { DonorSubmissionRoutes } from "../modules/donorSubmission/donorSubmission.route.js";
import { FundingRoutes } from "../modules/funding/funding.route.js";
import { DashboardRoutes } from "../modules/dashboard/dashboard.route.js";

const router = Router();

const moduleRoutes = [
  {
    // DonorRoutes already declares /donors and /donors/:id
    path: "/",
    route: DonorRoutes,
  },
  {
    path: "/donation-requests",
    route: DonationRequestRoutes,
  },
  {
    path: "/blood-requests",
    route: BloodRequestRoutes,
  },
  {
    path: "/volunteers",
    route: VolunteerRoutes,
  },
  {
    path: "/admins",
    route: AdminRoutes,
  },
  {
    path: "/users",
    route: UserRoutes,
  },
  {
    path: "/donor-submissions",
    route: DonorSubmissionRoutes,
  },
  {
    path: "/funding",
    route: FundingRoutes,
  },
  {
    path: "/dashboard",
    route: DashboardRoutes,
  },
];

moduleRoutes.forEach((moduleRoute) => {
  router.use(moduleRoute.path, moduleRoute.route);
});

export default router;
