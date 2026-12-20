import express from "express";
import cors from "cors";

import routes from "./routes/index.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use("/api/v1", routes);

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
