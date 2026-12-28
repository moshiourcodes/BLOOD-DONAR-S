import crypto from "node:crypto";
import mongoose, { type Types } from "mongoose";
import type Stripe from "stripe";

import {
  getCurrency,
  getFrontendUrl,
  getStripe,
  toStripeMinorUnits,
} from "../../config/stripe.js";
import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import type {
  CheckoutSessionResponse,
  CreateFundingInput,
  FundingListResponse,
  FundingPaymentStatus,
  FundingResponse,
  IFunding,
  MyFundingResponse,
  SessionFundingResponse,
} from "./funding.interface.js";
import { Funding } from "./funding.model.js";
import type { FundingListQuery } from "./funding.validation.js";

type StoredFunding = IFunding & { _id: Types.ObjectId };

/** Legacy records without paymentStatus were recorded as successful direct contributions. */
const SUCCESSFUL_FILTER: { $or: Array<Record<string, unknown>> } = {
  $or: [
    { paymentStatus: "succeeded" },
    { paymentStatus: { $exists: false } },
    { paymentStatus: null },
  ],
};

const toResponse = (doc: StoredFunding): FundingResponse => ({
  id: String(doc._id),
  contributorName: doc.contributorName,
  amount: doc.amount,
  currency: (doc.currency || "bdt").toLowerCase(),
  fundingDate: doc.fundingDate,
  paymentStatus: doc.paymentStatus ?? "succeeded",
});

const toMyResponse = (doc: StoredFunding): MyFundingResponse => ({
  ...toResponse(doc),
  contributorEmail: doc.contributorEmail,
  paymentDate: doc.paymentDate ?? null,
  ...(doc.stripeCheckoutSessionId
    ? { stripeCheckoutSessionId: doc.stripeCheckoutSessionId }
    : {}),
});

/** Only successful payments appear in shared contributions and totals. */
const getAllFunding = async (
  query: FundingListQuery = {},
): Promise<FundingListResponse> => {
  const filter = SUCCESSFUL_FILTER;
  const [docs, aggregation] = await Promise.all([
    Funding.find(filter).sort({ fundingDate: -1, _id: -1 }).lean<StoredFunding[]>(),
    Funding.aggregate<{ total: number; count: number }>([
      { $match: filter },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
  ]);

  const total = aggregation[0]?.total ?? 0;
  const count = aggregation[0]?.count ?? 0;

  const response: FundingListResponse = {
    records: docs.map(toResponse),
    total,
  };

  if (query.page !== undefined || query.limit !== undefined) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 1000);
    response.pagination = {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
    };
    response.records = response.records.slice((page - 1) * limit, page * limit);
  }

  return response;
};

const getTotalFunding = async (): Promise<number> => {
  const [result] = await Funding.aggregate<{ total: number }>([
    { $match: SUCCESSFUL_FILTER },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return result?.total ?? 0;
};

/** Verified owner's full funding history (including non-successful attempts). */
const getMyFunding = async (actor: AuthenticatedUser): Promise<MyFundingResponse[]> => {
  const docs = await Funding.find({
    $or: [
      { userId: actor.id },
      { userId: new mongoose.Types.ObjectId(actor.id) },
      { contributorId: actor.id },
      { contributorId: new mongoose.Types.ObjectId(actor.id) },
    ],
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean<StoredFunding[]>();
  return docs.map(toMyResponse);
};

/** Build the initial pending record plus Stripe metadata shared by all handlers. */
const createCheckoutSession = async (
  input: CreateFundingInput,
  actor?: AuthenticatedUser,
): Promise<CheckoutSessionResponse> => {
  const stripe = getStripe();
  const currency = getCurrency();
  const unitAmount = toStripeMinorUnits(input.amount);
  const frontendUrl = getFrontendUrl();

  const contributorName = actor ? actor.name : input.contributorName?.trim();
  const contributorEmail = actor
    ? actor.email
    : input.contributorEmail?.trim().toLowerCase();

  if (!contributorName || !contributorEmail) {
    throw new AppError("Contributor name and email are required", 400);
  }

  const metadata: Stripe.MetadataParam = {
    contributorName,
    contributorEmail,
    amount: String(input.amount),
    currency,
    ...(actor ? { userId: actor.id } : {}),
  };

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: unitAmount,
            product_data: {
              name: "BloodBondu Contribution",
              description: "Support blood donation and platform maintenance",
            },
          },
        },
      ],
      customer_email: contributorEmail,
      client_reference_id: actor?.id,
      metadata,
      payment_intent_data: { metadata },
      success_url: `${frontendUrl}/funding/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/funding/cancel`,
    },
    { idempotencyKey: crypto.randomUUID() },
  );

  if (!session.url) {
    throw new AppError("Unable to create Stripe Checkout URL", 502);
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  try {
    await Funding.findOneAndUpdate(
      { stripeCheckoutSessionId: session.id },
      {
        $setOnInsert: {
          contributorId: actor?.id ? new mongoose.Types.ObjectId(actor.id) : null,
          userId: actor?.id ? new mongoose.Types.ObjectId(actor.id) : null,
          contributorName,
          contributorEmail,
          amount: input.amount,
          currency,
          provider: "stripe",
          paymentStatus: "pending",
          fundingDate: new Date(),
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: paymentIntentId,
          transactionId: session.id,
        },
      },
      { upsert: true, new: true },
    );
  } catch (error) {
    // Concurrent retry with the same session id: keep the existing record.
    if (!isDuplicateKeyError(error)) throw error;
  }

  return {
    url: session.url,
    sessionId: session.id,
    amount: input.amount,
    currency,
  };
};

/** Map a Stripe Checkout Session to a payment status transition. */
const applySessionUpdate = async (
  session: Stripe.Checkout.Session,
  status: FundingPaymentStatus,
  eventId: string,
): Promise<void> => {
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const existing = await Funding.findOne({
    stripeCheckoutSessionId: session.id,
  }).lean<StoredFunding>();

  // Duplicate delivery of the same Stripe event is a no-op.
  if (existing?.stripeEventId === eventId) return;
  // Never downgrade a payment that has already succeeded.
  if (existing?.paymentStatus === "succeeded") return;

  const update: Record<string, unknown> = {
    paymentStatus: status,
    stripeEventId: eventId,
  };
  if (paymentIntentId) update.stripePaymentIntentId = paymentIntentId;
  if (status === "succeeded") {
    update.paymentDate = new Date();
    update.fundingDate = new Date();
  }

  await Funding.findOneAndUpdate(
    {
      stripeCheckoutSessionId: session.id,
      $or: [{ paymentStatus: "pending" }, { paymentStatus: { $exists: false } }],
    },
    { $set: update },
  );
};

/**
 * Process verified Stripe events idempotently. Only webhook-confirmed payments
 * can become `succeeded`; frontend redirects never change payment status.
 */
const processWebhookEvent = async (event: Stripe.Event): Promise<void> => {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status !== "paid") return;
      await applySessionUpdate(session, "succeeded", event.id);
      return;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await applySessionUpdate(session, "failed", event.id);
      return;
    }
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      await applySessionUpdate(session, "expired", event.id);
      return;
    }
    case "payment_intent.payment_failed": {
      const intent = event.data.object as Stripe.PaymentIntent;
      await Funding.findOneAndUpdate(
        {
          stripePaymentIntentId: intent.id,
          paymentStatus: "pending",
          stripeEventId: { $ne: event.id },
        },
        { $set: { paymentStatus: "failed", stripeEventId: event.id } },
      );
      return;
    }
    default:
      return;
  }
};

/**
 * Success-page status verification. Reads the persisted funding record first;
 * if the webhook has not arrived yet, consults Stripe directly and applies the
 * authoritative payment state without trusting the success URL alone.
 */
const getSessionFunding = async (
  sessionId: string,
): Promise<SessionFundingResponse> => {
  if (!/^cs_(test|live)_[A-Za-z0-9_]+$/.test(sessionId)) {
    throw new AppError("Invalid Stripe session id", 400);
  }

  let doc = await Funding.findOne({
    stripeCheckoutSessionId: sessionId,
  }).lean<StoredFunding>();

  if (doc?.paymentStatus === "pending") {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === "paid") {
      await applySessionUpdate(session, "succeeded", `session_reconcile_${sessionId}`);
    } else if (session.status === "expired") {
      await applySessionUpdate(session, "expired", `session_reconcile_${sessionId}`);
    }
    doc = await Funding.findOne({
      stripeCheckoutSessionId: sessionId,
    }).lean<StoredFunding>();
  }

  if (!doc) {
    throw new AppError("Funding session not found", 404);
  }

  return {
    paymentStatus: doc.paymentStatus ?? "pending",
    amount: doc.amount,
    currency: (doc.currency || "bdt").toLowerCase(),
    contributorName: doc.contributorName,
    contributorEmail: doc.contributorEmail,
  };
};

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

export const FundingService = {
  getAllFunding,
  getTotalFunding,
  getMyFunding,
  createCheckoutSession,
  processWebhookEvent,
  getSessionFunding,
};
