import { Router } from "express";
import { DonorRoutes } from "../modules/donor/donor.route.js";
import { VolunteerRoutes } from "../modules/volunteer/volunteer.route.js";
import { AdminRoutes } from "../modules/admin/admin.route.js";

const router = Router();

const moduleRoutes = [
  {
    // DonorRoutes already declares /donors and /donors/:id
    path: "/",
    route: DonorRoutes,
  },
  {
    path: "/volunteers",
    route: VolunteerRoutes,
  },
  {
    path: "/admins",
    route: AdminRoutes,
  },
];

moduleRoutes.forEach((moduleRoute) => {
  router.use(moduleRoute.path, moduleRoute.route);
});

export default router;
