import { AppError } from "../../utils/AppError.js";

export interface SubmissionListQuery {
  page: number;
  limit: number;
}

const MAX_LIMIT = 100;

export const parseSubmissionListQuery = (query: unknown): SubmissionListQuery => {
  const raw =
    typeof query === "object" && query !== null && !Array.isArray(query)
      ? (query as Record<string, unknown>)
      : {};

  const parsePositive = (value: unknown, fallback: number, key: string): number => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      throw new AppError(`Invalid ${key} value`, 400);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new AppError(`Invalid ${key} value`, 400);
    }
    return parsed;
  };

  return {
    page: parsePositive(raw.page, 1, "page"),
    limit: Math.min(parsePositive(raw.limit, 20, "limit"), MAX_LIMIT),
  };
};
