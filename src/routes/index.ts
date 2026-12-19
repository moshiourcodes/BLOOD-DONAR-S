
import { Router } from 'express';
import { DonorRoutes } from '../modules/donor/donor.route.js';
;
const router = Router();
const moduleRoutes = [
  {
    path: '/donors',
    route: DonorRoutes,
  },
];
moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
});
export default router;