import { AppError } from "../utils/AppError.js";
import {
  getTrustedVolunteerHeaderValue,
  TRUSTED_VOLUNTEER_HEADER,
} from "./auth.js";
import { getAuthInstance } from "./authInstance.js";

export interface ProvisionVolunteerIdentityInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Provision a Better Auth login identity (user + credential account) using
 * Better Auth's own sign-up endpoint and password hashing. Only trusted
 * server-side callers can pass the HMAC-derived internal volunteer header
 * that grants the `volunteer` role in databaseHooks.user.create.before.
 */
export const provisionVolunteerAuthIdentity = async (
  input: ProvisionVolunteerIdentityInput,
): Promise<{ userId: string; role: string; status: string }> => {
  const auth = getAuthInstance();
  if (!auth) {
    throw new AppError("Authentication is not configured", 503);
  }

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: input.name,
        email: input.email,
        password: input.password,
      },
      headers: {
        [TRUSTED_VOLUNTEER_HEADER]: getTrustedVolunteerHeaderValue(),
      },
    });

    const createdUser = result.user as unknown as {
      role?: unknown;
      status?: unknown;
    };
    return {
      userId: result.user.id,
      role:
        typeof createdUser.role === "string" ? createdUser.role : "volunteer",
      status:
        typeof createdUser.status === "string" ? createdUser.status : "active",
    };
  } catch (error) {
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status?: unknown }).status === "number"
        ? (error as { status: number }).status
        : typeof error === "object" &&
            error !== null &&
            "statusCode" in error &&
            typeof (error as { statusCode?: unknown }).statusCode === "number"
          ? (error as { statusCode: number }).statusCode
          : undefined;

    if (status === 409 || status === 422) {
      throw new AppError("An account with this email already exists", 409);
    }
    if (status === 400 || status === 401 || status === 403) {
      throw new AppError("Unable to provision volunteer credentials", 400);
    }
    throw new AppError("Unable to provision volunteer credentials", 500);
  }
};
