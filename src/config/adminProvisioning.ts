import { AppError } from "../utils/AppError.js";
import {
  getTrustedAdminHeaderValue,
  TRUSTED_ADMIN_HEADER,
} from "./auth.js";
import { getAuthInstance } from "./authInstance.js";

export interface ProvisionAdminIdentityInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Provision a Better Auth login identity (user + credential account) using
 * Better Auth's own sign-up endpoint and password hashing. Only trusted
 * server-side callers can pass the HMAC-derived internal header that grants
 * the `admin` role in databaseHooks.user.create.before.
 */
export const provisionAdminAuthIdentity = async (
  input: ProvisionAdminIdentityInput,
): Promise<{ userId: string; role: string }> => {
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
        [TRUSTED_ADMIN_HEADER]: getTrustedAdminHeaderValue(),
      },
    });

    const createdUser = result.user as unknown as { role?: unknown };
    const role = typeof createdUser.role === "string" ? createdUser.role : "admin";
    return { userId: result.user.id, role };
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
      throw new AppError("Unable to provision admin credentials", 400);
    }
    throw new AppError("Unable to provision admin credentials", 500);
  }
};
