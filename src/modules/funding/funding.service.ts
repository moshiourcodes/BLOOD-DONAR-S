import type { AuthenticatedUser } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateFundingInput, FundingResponse, IFunding } from "./funding.interface.js";
import { Funding } from "./funding.model.js";

type StoredFunding = IFunding & { _id: import("mongoose").Types.ObjectId };

/**
 * Public/private funding listing projection (requirements §15):
 * contributor name, amount and funding date only.
 */
const toResponse = (doc: StoredFunding): FundingResponse => ({
  id: String(doc._id),
  contributorName: doc.contributorName,
  amount: doc.amount,
  fundingDate: doc.fundingDate,
});

const getAllFunding = async (): Promise<FundingResponse[]> => {
  const docs = await Funding.find()
    .sort({ fundingDate: -1, _id: -1 })
    .lean<StoredFunding[]>();
  return docs.map(toResponse);
};

const getTotalFunding = async (): Promise<number> => {
  const [result] = await Funding.aggregate<{ total: number }>([
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return result?.total ?? 0;
};

const createFunding = async (
  actor: AuthenticatedUser,
  input: CreateFundingInput,
): Promise<FundingResponse> => {
  if (actor.status !== "active") {
    throw new AppError("Blocked accounts cannot contribute funding", 403);
  }

  const created = await Funding.create({
    ...input,
    contributorId: actor.id,
    contributorName: actor.name,
    contributorEmail: actor.email,
    fundingDate: new Date(),
  });
  const doc = await Funding.findById(created._id).lean<StoredFunding>();
  if (!doc) throw new AppError("Unable to load contribution", 500);
  return toResponse(doc);
};

export const FundingService = {
  getAllFunding,
  getTotalFunding,
  createFunding,
};
