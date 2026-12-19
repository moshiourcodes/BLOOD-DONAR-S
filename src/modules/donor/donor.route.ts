
// import { DonorController } from "./donor.controller.js";
// import express from "express";


// const router = express.Router();


// router.get('/donors', DonorController.getAllDonors );        
// router.post('/',DonorController.createDonor)
// export const DonorRoutes = router;








import express from "express";
import { DonorController } from "./donor.controller.js";

const router = express.Router();

router.get("/donors", DonorController.getAllDonors);

router.post("/donors", DonorController.createDonor);

export const DonorRoutes = router;
