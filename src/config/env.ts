import dotenv from "dotenv";

dotenv.config();

/** Development default kept in sync with the existing .env (PORT=8080). */
const DEFAULT_PORT = 8080;
const DEFAULT_CORS_ORIGIN = "http://localhost:3000";

export interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DATABASE_URL: string;
  /** Explicit list of allowed frontend origins; credentials are enabled. */
  CORS_ORIGIN: string[];
  // Readiness for later phases. These are intentionally not required or used yet.
  JWT_SECRET?: string;
  JWT_EXPIRES_IN?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  CHATBOT_API_KEY?: string;
  IMAGEBB_API_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Three-letter ISO currency for Stripe Checkout; default BDT. */
  STRIPE_CURRENCY?: string;
  FRONTEND_URL?: string;
}

const required = (key: string): string => {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const optional = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value && value.length > 0 ? value : undefined;
};

const parsePort = (value: string | undefined): number => {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_PORT;
  }

  const port = Number(value.trim());
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error("Invalid PORT: expected an integer between 1 and 65535");
  }
  return port;
};

const parseCorsOrigins = (value: string | undefined): string[] => {
  const raw = value?.trim() || DEFAULT_CORS_ORIGIN;
  const origins = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    return [DEFAULT_CORS_ORIGIN];
  }

  // A wildcard cannot be combined with credentialed requests. Requiring
  // explicit origins also keeps the setup compatible with Better Auth cookies.
  if (origins.includes("*")) {
    throw new Error(
      "Invalid CORS_ORIGIN: '*' is not allowed when credentials are enabled; list explicit origins",
    );
  }

  for (const origin of origins) {
    try {
      new URL(origin);
    } catch {
      throw new Error(`Invalid CORS_ORIGIN entry: ${origin}`);
    }
  }

  return origins;
};

const env: EnvConfig = {
  PORT: parsePort(process.env.PORT),
  NODE_ENV: process.env.NODE_ENV?.trim() || "development",
  DATABASE_URL: required("DATABASE_URL"),
  CORS_ORIGIN: parseCorsOrigins(process.env.CORS_ORIGIN),
  JWT_SECRET: optional("JWT_SECRET"),
  JWT_EXPIRES_IN: optional("JWT_EXPIRES_IN"),
  BETTER_AUTH_SECRET: optional("BETTER_AUTH_SECRET"),
  BETTER_AUTH_URL: optional("BETTER_AUTH_URL"),
  CHATBOT_API_KEY: optional("CHATBOT_API_KEY"),
  IMAGEBB_API_KEY: optional("IMAGEBB_API_KEY"),
  STRIPE_SECRET_KEY: optional("STRIPE_SECRET_KEY"),
  STRIPE_WEBHOOK_SECRET: optional("STRIPE_WEBHOOK_SECRET"),
  STRIPE_CURRENCY: optional("STRIPE_CURRENCY"),
  FRONTEND_URL: optional("FRONTEND_URL"),
};

export default env;
