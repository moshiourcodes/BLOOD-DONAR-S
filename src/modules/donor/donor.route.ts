
import { DonorController } from "./donor.controller.js";
import express from "express";


const router = express.Router();


router.get('/donors', DonorController.getAllDonors );        

export const DonorRoutes = router;
