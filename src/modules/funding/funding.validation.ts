import { AppError } from "../../utils/AppError.js";
import type { CreateFundingInput } from "./funding.interface.js";

const ALLOWED_FIELDS = new Set([
  "amount",
  "contributorName",
  "contributorEmail",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate a Stripe Checkout request. Identity fields are accepted only for
 * public contributors; authenticated contributors use their verified DB
 * identity instead of anything supplied by the frontend.
 */
export const validateCreateFundingPayload = (
  body: unknown,
): CreateFundingInput => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError("Invalid funding payload", 400);
  }
  const record = body as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_FIELDS.has(key)) {
      throw new AppError(`Field "${key}" is not allowed`, 400);
    }
  }

  const rawAmount = record.amount;
  const amount =
    typeof rawAmount === "number"
      ? rawAmount
      : typeof rawAmount === "string" && rawAmount.trim() !== ""
        ? Number(rawAmount)
        : NaN;
  if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) {
    throw new AppError("Funding amount must be between 1 and 1000000", 400);
  }
  const rounded = Math.round(amount * 100) / 100;
  if (Math.round(rounded * 100) < 100) {
    throw new AppError("Funding amount must be at least 1", 400);
  }

  let contributorName: string | undefined;
  if (record.contributorName !== undefined) {
    if (typeof record.contributorName !== "string") {
      throw new AppError("Contributor name must be a string", 400);
    }
    const trimmed = record.contributorName.trim();
    if (trimmed.length < 2 || trimmed.length > 120) {
      throw new AppError("Contributor name must be between 2 and 120 characters", 400);
    }
    contributorName = trimmed;
  }

  let contributorEmail: string | undefined;
  if (record.contributorEmail !== undefined) {
    if (typeof record.contributorEmail !== "string") {
      throw new AppError("Contributor email must be a string", 400);
    }
    const trimmed = record.contributorEmail.trim().toLowerCase();
    if (trimmed.length > 255 || !EMAIL_PATTERN.test(trimmed)) {
      throw new AppError("Enter a valid contributor email", 400);
    }
    contributorEmail = trimmed;
  }

  return {
    amount: rounded,
    ...(contributorName !== undefined ? { contributorName } : {}),
    ...(contributorEmail !== undefined ? { contributorEmail } : {}),
  };
};

export interface FundingListQuery {
  page?: number;
  limit?: number;
}

export const parseFundingListQuery = (query: unknown): FundingListQuery => {
  if (typeof query !== "object" || query === null || Array.isArray(query)) {
    return {};
  }
  const record = query as Record<string, unknown>;
  const parse = (key: string): number | undefined => {
    const value = record[key];
    if (value === undefined) return undefined;
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      throw new AppError(`Invalid ${key} value`, 400);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new AppError(`Invalid ${key} value`, 400);
    }
    return parsed;
  };
  return { page: parse("page"), limit: parse("limit") };
};
