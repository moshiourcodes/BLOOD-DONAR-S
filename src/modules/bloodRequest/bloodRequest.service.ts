import mongoose, { type Types } from "mongoose";

import { AppError } from "../../utils/AppError.js";
import {
  type CreateBloodRequestInput,
  type IBloodRequest,
} from "./bloodRequest.interface.js";
import { BloodRequest } from "./bloodRequest.model.js";
import { validateObjectId } from "./bloodRequest.validation.js";

type StoredBloodRequest = IBloodRequest & { _id: Types.ObjectId };

/** Public response shape: id + form fields + status + timestamps, no __v/_id. */
const toResponse = (doc: StoredBloodRequest) => ({
  id: String(doc._id),
  patientName: doc.patientName,
  patientAge: doc.patientAge,
  gender: doc.gender,
  bloodGroup: doc.bloodGroup,
  unitsNeeded: doc.unitsNeeded,
  patientType: doc.patientType,
  hospitalName: doc.hospitalName,
  location: doc.location,
  requiredDate: doc.requiredDate,
  urgency: doc.urgency,
  additionalInformation: doc.additionalInformation,
  status: doc.status,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const createBloodRequest = async (
  input: CreateBloodRequestInput,
) => {
  try {
    const created = await BloodRequest.create({
      ...input,
      status: "pending",
    });
    const doc = await BloodRequest.findById(created._id).lean<StoredBloodRequest>();
    if (!doc) {
      throw new AppError("Unable to load created blood request", 500);
    }
    return toResponse(doc);
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const messages = Object.values(error.errors).map((issue) => issue.message);
      throw new AppError(messages.join("; ") || "Invalid blood request data", 400);
    }
    if (error instanceof mongoose.Error.CastError) {
      throw new AppError("Invalid blood request data", 400);
    }
    throw error;
  }
};

const getAllBloodRequests = async () => {
  const docs = await BloodRequest.find()
    .sort({ createdAt: -1, _id: -1 })
    .lean<StoredBloodRequest[]>();
  return docs.map(toResponse);
};

const getBloodRequestById = async (id: string) => {
  const validId = validateObjectId(id);
  const doc = await BloodRequest.findById(validId).lean<StoredBloodRequest>();
  if (!doc) {
    throw new AppError("Blood request not found", 404);
  }
  return toResponse(doc);
};

export const BloodRequestService = {
  createBloodRequest,
  getAllBloodRequests,
  getBloodRequestById,
};
