import type { Request, RequestHandler, Response } from "express";

import { getStripeWebhookSecret, getStripe } from "../../config/stripe.js";
import { AppError } from "../../utils/AppError.js";
import { sendError, sendSuccess } from "../../utils/apiResponse.js";
import { FundingService } from "./funding.service.js";
import {
  parseFundingListQuery,
  validateCreateFundingPayload,
} from "./funding.validation.js";

const handle =
  (action: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    void action(req, res).catch(next);
  };

const getAll = handle(async (req, res) => {
  const result = await FundingService.getAllFunding(parseFundingListQuery(req.query));
  sendSuccess(res, "Funding records retrieved successfully", result);
});

const getMyFunding = handle(async (req, res) => {
  const actor = req.authUser;
  if (!actor) throw new AppError("Unauthorized", 401);
  const result = await FundingService.getMyFunding(actor);
  sendSuccess(res, "My funding history retrieved successfully", result);
});

const getSessionStatus = handle(async (req, res) => {
  const result = await FundingService.getSessionFunding(String(req.params.sessionId));
  sendSuccess(res, "Funding session status retrieved successfully", result);
});

const createCheckoutSession = handle(async (req, res) => {
  const actor = req.authUser;
  if (actor && actor.status !== "active") {
    throw new AppError("Blocked accounts cannot contribute funding", 403);
  }
  const input = validateCreateFundingPayload(req.body);
  const result = await FundingService.createCheckoutSession(input, actor);
  sendSuccess(res, "Stripe Checkout session created successfully", result, 201);
});

/** Raw-body Stripe webhook with signature verification (mounted before express.json). */
const webhook: RequestHandler = async (req, res, next) => {
  try {
    const signature = req.headers["stripe-signature"];
    if (typeof signature !== "string" || signature.trim() === "") {
      throw new AppError("Missing stripe-signature header", 400);
    }
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === "string" ? req.body : JSON.stringify(req.body));
    const event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      getStripeWebhookSecret(),
    );
    await FundingService.processWebhookEvent(event);
    sendSuccess(res, "Webhook processed successfully", { received: true });
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    // Stripe signature verification errors must return 400, not 500.
    if (error instanceof Error && error.message.toLowerCase().includes("signature")) {
      sendError(res, 400, "Invalid Stripe webhook signature");
      return;
    }
    next(error);
  }
};

export const FundingController = {
  getAll,
  getMyFunding,
  getSessionStatus,
  createCheckoutSession,
  webhook,
};
