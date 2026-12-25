import mongoose from "mongoose";

import { getAuth } from "../config/auth.js";
import { setAuthInstance } from "../config/authInstance.js";
import connectDB from "../config/db.js";
import { AdminService } from "../modules/admin/admin.service.js";

/**
 * Trusted one-time admin setup CLI.
 *
 * Usage (from api/):
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... npx tsx src/scripts/provision-admin.ts
 *
 * Never logs the password or password hash. Safe to re-run: it links the
 * existing `admins` profile to an existing Better Auth admin identity or
 * provisions one if missing, without creating duplicate records.
 */
const main = async (): Promise<void> => {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim();

  if (!email || !password || password.length < 8) {
    throw new Error(
      "ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD (at least 8 characters) are required",
    );
  }

  await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection is not available");
  setAuthInstance(getAuth(db));

  const admin = await AdminService.linkOrProvisionExistingAdmin({
    name: name || email,
    email,
    password,
    adminStatus: "active",
  });

  console.log(
    `Admin identity ready: email=${admin.email}, userId=${String(admin.userId)}`,
  );
  await mongoose.disconnect();
};

main().catch((error: unknown) => {
  console.error(
    "Admin provisioning failed:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exitCode = 1;
});
