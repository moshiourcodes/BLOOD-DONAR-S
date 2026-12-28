import Stripe from "stripe";

import { AppError } from "../utils/AppError.js";
import env from "./env.js";

let client: Stripe | null = null;

const DEFAULT_FRONTEND_URL = "http://localhost:3000";
const DEFAULT_CURRENCY = "bdt";

/** Lazily create the official Stripe SDK client from the backend secret key. */
export const getStripe = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      "Stripe payments are not configured. Set STRIPE_SECRET_KEY in api/.env.",
      503,
    );
  }
  if (!client) {
    client = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return client;
};

export const getStripeWebhookSecret = (): string => {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      "Stripe webhooks are not configured. Set STRIPE_WEBHOOK_SECRET in api/.env.",
      503,
    );
  }
  return env.STRIPE_WEBHOOK_SECRET;
};

/** Base URL used for Checkout success and cancel redirects. */
export const getFrontendUrl = (): string => {
  const raw = env.FRONTEND_URL?.trim() || DEFAULT_FRONTEND_URL;
  return raw.replace(/\/+$/, "");
};

/** ISO currency (lowercase), BDT by default when supported by the merchant. */
export const getCurrency = (): string =>
  (env.STRIPE_CURRENCY?.trim() || DEFAULT_CURRENCY).toLowerCase();

/**
 * Stripe amounts are integer minor units. BDT uses 2 decimal places (paisa),
 * so ৳500 becomes 50000.
 */
export const toStripeMinorUnits = (amount: number): number =>
  Math.round(amount * 100);
