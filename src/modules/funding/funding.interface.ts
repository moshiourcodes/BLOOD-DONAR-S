import type { Types } from "mongoose";

/** Payment states tracked for Stripe Checkout contributions. */
export const FUNDING_PAYMENT_STATUSES = [
  "pending",
  "succeeded",
  "failed",
  "canceled",
  "expired",
] as const;

export type FundingPaymentStatus = (typeof FUNDING_PAYMENT_STATUSES)[number];

/** Contribution record in the single shared `funding` collection. */
export interface IFunding {
  _id?: Types.ObjectId;
  /** Legacy required owner reference; optional for public Stripe contributions. */
  contributorId?: Types.ObjectId | string | null;
  /** Verified Better Auth user ID when the contributor was signed in. */
  userId?: Types.ObjectId | string | null;
  contributorName: string;
  contributorEmail: string;
  amount: number;
  currency?: string;
  fundingDate: Date;
  /** "stripe" for Checkout contributions; "direct" for legacy records. */
  provider?: string;
  transactionId?: string;
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string | null;
  /** Stripe event ID that finalized the payment (duplicate-event guard). */
  stripeEventId?: string;
  /** Legacy records without paymentStatus are treated as successful. */
  paymentStatus?: FundingPaymentStatus;
  paymentDate?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateFundingInput {
  amount: number;
  contributorName?: string;
  contributorEmail?: string;
}

export interface FundingResponse {
  id: string;
  contributorName: string;
  amount: number;
  currency: string;
  fundingDate: Date;
  paymentStatus: FundingPaymentStatus;
}

export interface MyFundingResponse extends FundingResponse {
  contributorEmail: string;
  paymentDate: Date | null;
  stripeCheckoutSessionId?: string;
}

export interface CheckoutSessionResponse {
  url: string;
  sessionId: string;
  amount: number;
  currency: string;
}

export interface FundingListResponse {
  records: FundingResponse[];
  total: number;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

export interface SessionFundingResponse {
  paymentStatus: FundingPaymentStatus;
  amount: number;
  currency: string;
  contributorName: string;
  contributorEmail: string;
}
