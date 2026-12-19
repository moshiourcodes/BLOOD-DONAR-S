import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { DonorController } from './modules/donor/donor.controller.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));



app.use('/api/v1', DonorController.getAllDonors);




app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Express TypeScript API is running',
  });
});

app.use(globalErrorHandler);

export default app;