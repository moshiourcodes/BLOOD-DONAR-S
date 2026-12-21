import mongoose from "mongoose";

import app, { clearAuthHandler, registerAuthHandler } from "./app.js";
import { getAuth, resetAuth } from "./config/auth.js";
import env from "./config/env.js";
import connectDB from "./config/db.js";

/**
 * Initialise Better Auth from the existing Mongoose connection only.
 * No second MongoDB client is created and the shared `user` collection is
 * managed by the same Db instance.
 */
const initializeAuth = (): void => {
  // Always drop the previous handler first. If this attempt fails, no stale
  // auth instance from an earlier connection/configuration can keep serving.
  clearAuthHandler();

  const db = mongoose.connection.db;
  if (!db) {
    console.error("Authentication disabled: MongoDB connection is not available");
    return;
  }

  try {
    registerAuthHandler(getAuth(db));
    console.log("Better Auth handler mounted at /api/auth");
  } catch (error) {
    // Validation messages never contain secret values. Nothing else is logged.
    console.error(
      `Authentication disabled: ${error instanceof Error ? error.message : "unknown configuration error"}`,
    );
  }
};

const startServer = async (): Promise<void> => {
  try {
    await connectDB();

    // If the connection is replaced after a reconnect, rebuild the auth
    // instance instead of silently keeping an obsolete Db.
    mongoose.connection.on("reconnected", () => {
      resetAuth();
      initializeAuth();
    });

    initializeAuth();

    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error);
    process.exit(1);
  }
};

startServer();
