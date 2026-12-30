import { createHmac, timingSafeEqual } from "node:crypto";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins/jwt";
import mongoose from "mongoose";
import type { Db } from "mongodb";

import { DonorService } from "../modules/donor/donor.service.js";
import { User } from "../modules/user/user.model.js";
import env from "./env.js";

interface CreatedAuthUser {
  id?: string;
  _id?: string;
  name: string;
  role?: string;
  bloodGroup?: string | null;
  district?: string | null;
  upazila?: string | null;
}

/**
 * Internal headers used only by trusted server-side role provisioning.
 * Each role has its own header and HMAC scope so a token for one privileged
 * role cannot be used to create an identity for another.
 */
export const TRUSTED_ADMIN_HEADER = "x-bloodbondu-trusted-admin";
export const TRUSTED_VOLUNTEER_HEADER = "x-bloodbondu-trusted-volunteer";

type PrivilegedRole = "admin" | "volunteer";

const getTrustedRoleHeaderValue = (role: PrivilegedRole): string =>
  createHmac("sha256", env.BETTER_AUTH_SECRET ?? "")
    .update(`bloodbondu-trusted-${role}-provisioning`)
    .digest("hex");

export const getTrustedAdminHeaderValue = (): string =>
  getTrustedRoleHeaderValue("admin");

export const getTrustedVolunteerHeaderValue = (): string =>
  getTrustedRoleHeaderValue("volunteer");

const isTrustedRoleContext = (
  context: { headers?: Headers } | null,
  role: PrivilegedRole,
): boolean => {
  const header =
    role === "admin" ? TRUSTED_ADMIN_HEADER : TRUSTED_VOLUNTEER_HEADER;
  const expected = getTrustedRoleHeaderValue(role);
  const provided = context?.headers?.get(header);
  if (!provided || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
};

const getTrustedProvisionedRole = (context: {
  headers?: Headers;
} | null): PrivilegedRole | null => {
  if (isTrustedRoleContext(context, "admin")) return "admin";
  if (isTrustedRoleContext(context, "volunteer")) return "volunteer";
  return null;
};

const MIN_SECRET_LENGTH = 32;
const DEFAULT_SECRET = "better-auth-secret-12345678901234567890";
const DEFAULT_JWT_EXPIRY = "15m";
const JWT_EXPIRY_PATTERN =
  /^\d+\s*(s|secs|second|seconds|m|minute|minutes|min|mins|h|hour|hours|hr|hrs|d|day|days|w|week|weeks|y|year|years|yr|yrs)$/i;

export interface AuthEnvValues {
  secret?: string;
  baseURL?: string;
  expiresIn?: string;
}

/**
 * Validate auth-only environment values when authentication is initialized,
 * not when the Express backend starts. Better Auth itself only warns for a
 * short secret and for a missing base URL; this makes both hard failures.
 *
 * Secret rule follows Better Auth's guidance: at least 32 random characters,
 * never its built-in default. URL rule follows `baseURL`: an absolute http(s)
 * origin without embedded credentials.
 */
export const validateAuthEnv = (
  values: AuthEnvValues,
): { secret: string; baseURL: string; expiresIn: string } => {
  const secret = values.secret?.trim();
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET is required to initialize authentication");
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `BETTER_AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters long`,
    );
  }
  if (secret === DEFAULT_SECRET) {
    throw new Error("BETTER_AUTH_SECRET must not be Better Auth's default secret");
  }

  const rawBaseURL = values.baseURL?.trim();
  if (!rawBaseURL) {
    throw new Error("BETTER_AUTH_URL is required to initialize authentication");
  }

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(rawBaseURL)) {
    throw new Error(
      "BETTER_AUTH_URL must be an absolute URL (for example http://localhost:8080)",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBaseURL);
  } catch {
    throw new Error(
      "BETTER_AUTH_URL must be an absolute URL (for example http://localhost:8080)",
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use http or https");
  }
  if (parsed.username || parsed.password) {
    throw new Error("BETTER_AUTH_URL must not contain embedded credentials");
  }

  const expiresIn = values.expiresIn?.trim() || DEFAULT_JWT_EXPIRY;
  if (!JWT_EXPIRY_PATTERN.test(expiresIn)) {
    throw new Error(
      "JWT_EXPIRES_IN must be a time span such as 15m or 7d when provided",
    );
  }

  // Better Auth normalizes baseURL to its origin; match that exactly so the
  // JWT issuer/audience and the verification middleware use the same value.
  return { secret, baseURL: parsed.origin, expiresIn };
};

/**
 * Better Auth configuration.
 *
 * The MongoDB adapter writes to the same singular `user` collection that the
 * Mongoose User model reads (`usePlural` is left at its default of false).
 * Better Auth owns identity/authentication; password hashes live in its
 * `account` collection, never in `user`.
 *
 * `server.ts` calls `getAuth(db)` after the database connection is open and
 * registers the resulting handler at `/api/auth/*splat` in `app.ts`.
 */
export const buildAuthOptions = (db: Db): BetterAuthOptions => {
  const authEnv = validateAuthEnv({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    expiresIn: env.JWT_EXPIRES_IN,
  });

  // Production frontend (bloodbondhu-one.vercel.app) and API
  // (bloodbondhu-s.vercel.app) are cross-site under the vercel.app public
  // suffix. Lax cookies are withheld on cross-site fetch requests, so the
  // session cookie must be SameSite=None; Secure in production. Localhost
  // development keeps SameSite=Lax with Secure=false.
  const isSecureProduction =
    env.NODE_ENV === "production" || authEnv.baseURL.startsWith("https:");

  return {
    baseURL: authEnv.baseURL,
    secret: authEnv.secret,
    trustedOrigins: env.CORS_ORIGIN,

    advanced: {
      defaultCookieAttributes: isSecureProduction
        ? { sameSite: "none", secure: true, httpOnly: true, path: "/" }
        : { sameSite: "lax", secure: false, httpOnly: true, path: "/" },
    },

    emailAndPassword: {
      enabled: true,
    },

    // Registration accepts `avatar` as the public field name. Better Auth's
    // sign-up endpoint only reads its core `image` field, so map the alias here
    // before the endpoint runs. `confirm_password` is never forwarded to the
    // database: only known schema fields survive Better Auth's input parsing.
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") return;

        const body = ctx.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) return;

        const record = body as Record<string, unknown>;
        if (record.image !== undefined) return;
        if (typeof record.avatar !== "string") return;

        return { context: { body: { ...record, image: record.avatar } } };
      }),
    },

    database: mongodbAdapter(db),

    user: {
      // Reuse Better Auth's `image` field as the physical `avatar` column so the
      // app and the adapter share one field instead of two competing avatars.
      fields: {
        image: "avatar",
      },
      additionalFields: {
        // `input: false` stops public sign-up bodies from assigning privileged
        // roles or a status. Values are server-controlled defaults.
        role: {
          type: "string",
          required: true,
          defaultValue: "donor",
          input: false,
        },
        status: {
          type: "string",
          required: true,
          defaultValue: "active",
          input: false,
        },
        bloodGroup: {
          type: "string",
          required: false,
        },
        district: {
          type: "string",
          required: false,
        },
        upazila: {
          type: "string",
          required: false,
        },
      },
    },

    databaseHooks: {
      user: {
        create: {
          // Public signups always get donor/active. Only trusted server-side
          // provisioning carrying the role-specific HMAC-derived header may
          // create an admin or volunteer identity.
          before: async (user, context) => ({
            data: {
              ...user,
              role: getTrustedProvisionedRole(context) ?? "donor",
              status: "active",
            },
          }),
          after: async (user) => {
            const created = user as unknown as CreatedAuthUser;
            const userId = String(created.id ?? created._id ?? "");
            if (created.role !== "donor" || !mongoose.isValidObjectId(userId)) {
              return;
            }

            try {
              await DonorService.createDonorProfileForUser({
                id: userId,
                name: created.name,
                role: created.role,
                bloodGroup: created.bloodGroup,
                district: created.district,
                upazila: created.upazila,
              });
            } catch (error) {
              // Roll back the auth identity so no orphan user remains when the
              // linked donor profile cannot be created.
              console.error(
                "Donor profile creation failed during signup:",
                error instanceof Error ? error.message : "unknown error",
              );
              await User.findByIdAndDelete(userId).catch(() => undefined);
              await mongoose.connection.db
                ?.collection("account")
                .deleteMany({ userId })
                .catch(() => undefined);
              throw new APIError("INTERNAL_SERVER_ERROR", {
                message: "Registration could not be completed. Please try again.",
              });
            }
          },
        },
        update: {
          // Defense in depth: no update endpoint can change a user's role or
          // status, even if additional fields or plugins change later.
          before: async (user) => {
            const data: Record<string, unknown> = { ...user };
            delete data.role;
            delete data.status;
            return { data: data as typeof user };
          },
        },
      },
      session: {
        // Server-side login guard: a blocked user cannot obtain a session.
        // Runs for every session creation (sign-in and sign-up auto sign-in).
        create: {
          before: async (session) => {
            const userId = String(session.userId);
            if (!mongoose.isValidObjectId(userId)) return;

            const existing = await User.findById(userId).select("status").lean();
            if (existing?.status === "blocked") {
              throw new APIError("FORBIDDEN", {
                message: "This account is blocked",
              });
            }
          },
        },
      },
    },

    plugins: [
      // Prepared for the approved JWT integration. The plugin adds /token and
      // /jwks endpoints and exposes `verifyJWT` for the Phase 2B.3 middleware.
      jwt({
        jwt: {
          issuer: authEnv.baseURL,
          audience: "bloodbondu-api",
          expirationTime: authEnv.expiresIn,
          definePayload: ({ user }) => ({
            role: user.role,
            status: user.status,
          }),
        },
      }),
    ],
  };
};

/** Minimal shape of the verified JWT payload we rely on. */
export interface VerifiedJwtPayload {
  sub: string;
  aud: string;
  [claim: string]: unknown;
}

/**
 * The JWT plugin endpoints are not inferred when options are typed as the
 * generic `BetterAuthOptions`, so expose the one endpoint this backend uses
 * with an explicit, strict signature.
 */
export interface JwtAuthApi {
  verifyJWT(input: {
    body: { token: string };
  }): Promise<{ payload: VerifiedJwtPayload | null }>;
}

const createBaseAuth = (db: Db) => betterAuth(buildAuthOptions(db));

type BaseAuth = ReturnType<typeof createBaseAuth>;

export type Auth = BaseAuth & { api: BaseAuth["api"] & JwtAuthApi };

export const createAuth = (db: Db): Auth => createBaseAuth(db) as Auth;

let cachedAuth: Auth | null = null;
let cachedDb: Db | null = null;

/**
 * Lazily create a single auth instance once the MongoDB Db is available.
 * The cache is keyed by Db identity so a genuinely new connection is not
 * silently reused after a reconnect.
 */
export const getAuth = (db: Db): Auth => {
  if (!cachedAuth || cachedDb !== db) {
    cachedAuth = createAuth(db);
    cachedDb = db;
  }
  return cachedAuth;
};

/** Invalidate the cache when the underlying MongoDB connection is replaced. */
export const resetAuth = (): void => {
  cachedAuth = null;
  cachedDb = null;
};
