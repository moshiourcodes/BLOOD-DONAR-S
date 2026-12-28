import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import env from "./config/env.js";
import { FundingController } from "./modules/funding/funding.controller.js";
import type { Auth } from "./config/auth.js";
import { setAuthInstance } from "./config/authInstance.js";
import routes from "./routes/index.js";
import notFoundHandler from "./middlewares/notFoundHandler.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";

const app = express();

type AuthNodeHandler = ReturnType<typeof toNodeHandler>;

let authHandler: AuthNodeHandler | null = null;

/** Register the Better Auth handler once the database connection is open. */
export const registerAuthHandler = (auth: Auth): void => {
  setAuthInstance(auth);
  authHandler = toNodeHandler(auth);
};

/** Remove any previously registered handler (e.g. before re-initialisation). */
export const clearAuthHandler = (): void => {
  setAuthInstance(null);
  authHandler = null;
};

// Middleware — explicit origins and credentials for Better Auth cookies.
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "stripe-signature"],
  }),
);


app.all("/api/auth/*splat", (req, res) => {
  if (!authHandler) {
    res.status(503).json({
      success: false,
      message:
        "Authentication is not configured. Set BETTER_AUTH_SECRET and BETTER_AUTH_URL in api/.env and restart the server.",
    });
    return;
  }
  return authHandler(req, res);
});

// Stripe webhooks require the exact raw body for signature verification;
// this must be registered before express.json().
app.post(
  "/api/v1/funding/webhook",
  express.raw({ type: "application/json" }),
  FundingController.webhook,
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
