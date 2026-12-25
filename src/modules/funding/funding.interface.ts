import type { Types } from "mongoose";

/** Contribution record in the `funding` collection (requirements §15, §19). */
export interface IFunding {
  _id?: Types.ObjectId;
  contributorId: Types.ObjectId | string;
  contributorName: string;
  contributorEmail: string;
  amount: number;
  fundingDate: Date;
  /** Payment provider reference; direct contributions have provider "direct". */
  provider?: string;
  transactionId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateFundingInput {
  amount: number;
  provider?: string;
  transactionId?: string;
}

export interface FundingResponse {
  id: string;
  contributorName: string;
  amount: number;
  fundingDate: Date;
}
