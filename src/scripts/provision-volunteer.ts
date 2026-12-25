import mongoose from "mongoose";

import { getAuth } from "../config/auth.js";
import { setAuthInstance } from "../config/authInstance.js";
import connectDB from "../config/db.js";
import { VolunteerService } from "../modules/volunteer/volunteer.service.js";

/**
 * Trusted one-time volunteer setup CLI for existing `volunteers` profiles.
 *
 * Usage (from api/):
 *   VOLUNTEER_EMAIL=... VOLUNTEER_PASSWORD=... VOLUNTEER_NAME=... npx tsx src/scripts/provision-volunteer.ts
 *
 * Never logs the password or password hash. Safe to re-run: it links the
 * existing `volunteers` profile to an existing Better Auth volunteer identity
 * or provisions one if missing, without creating duplicate records.
 */
const main = async (): Promise<void> => {
  const email = process.env.VOLUNTEER_EMAIL?.trim();
  const password = process.env.VOLUNTEER_PASSWORD;
  const name = process.env.VOLUNTEER_NAME?.trim();

  if (!email || !password || password.length < 8) {
    throw new Error(
      "VOLUNTEER_EMAIL, VOLUNTEER_NAME and VOLUNTEER_PASSWORD (at least 8 characters) are required",
    );
  }

  await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection is not available");
  setAuthInstance(getAuth(db));

  const volunteer = await VolunteerService.linkOrProvisionExistingVolunteer({
    name: name || email,
    email,
    password,
  });

  console.log(
    `Volunteer identity ready: email=${volunteer.email}, userId=${String(volunteer.userId)}`,
  );
  await mongoose.disconnect();
};

main().catch((error: unknown) => {
  console.error(
    "Volunteer provisioning failed:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exitCode = 1;
});
