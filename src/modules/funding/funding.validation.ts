import { AppError } from "../../utils/AppError.js";
import type { CreateFundingInput } from "./funding.interface.js";

const ALLOWED_FIELDS = new Set(["amount", "provider", "transactionId"]);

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

  let provider: string | undefined;
  if (record.provider !== undefined) {
    if (typeof record.provider !== "string" || record.provider.length > 50) {
      throw new AppError("Invalid funding provider", 400);
    }
    provider = record.provider.trim() || "direct";
  }

  let transactionId: string | undefined;
  if (record.transactionId !== undefined) {
    if (
      typeof record.transactionId !== "string" ||
      record.transactionId.length > 120
    ) {
      throw new AppError("Invalid transaction id", 400);
    }
    transactionId = record.transactionId.trim() || undefined;
  }

  return {
    amount: Math.round(amount * 100) / 100,
    ...(provider !== undefined ? { provider } : {}),
    ...(transactionId !== undefined ? { transactionId } : {}),
  };
};
