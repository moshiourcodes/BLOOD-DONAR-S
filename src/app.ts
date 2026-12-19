// import express, { NextFunction, Request, Response } from 'express';
// import cors from 'cors';
// import { DonorController } from './modules/donor/donor.controller.js';
// import globalErrorHandler from './middlewares/globalErrorHandler.js';

// const app = express();
// app.use(cors());
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));



// app.use('/api/v1', DonorController.getAllDonors);




// app.get('/', (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: 'Express TypeScript API is running',
//   });
// });

// app.use(globalErrorHandler);

// export default app;






import express from "express";
import cors from "cors";

import { DonorRoutes } from "./modules/donor/donor.route.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use("/api/v1", DonorRoutes);

// Root route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BloodBondu Express TypeScript API is running",
  });
});

// Global error handler
app.use(globalErrorHandler);

export default app;
