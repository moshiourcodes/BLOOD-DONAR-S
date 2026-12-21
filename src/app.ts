import express from "express";
import cors from "cors";

import env from "./config/env.js";
import routes from "./routes/index.js";
import notFoundHandler from "./middlewares/notFoundHandler.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";

const app = express();

// Middleware — explicit origins and credentials for future auth cookies.
// The Better Auth handler will be mounted before express.json() in Phase 2B.
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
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

// Unknown routes first, then the centralized error handler.
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
