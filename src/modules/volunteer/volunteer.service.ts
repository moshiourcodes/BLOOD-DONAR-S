import mongoose from "mongoose";
import { IVolunteer } from "./volunteer.interface.js";
import { Volunteer } from "./volunteer.model.js";

export type CreateVolunteerPayload = Pick<
  IVolunteer,
  "name" | "email" | "phone" | "volunteerLocation" | "volunteerInformation"
> &
  Partial<
    Pick<
      IVolunteer,
      "volunteerStatus" | "editButton" | "deleteButton" | "viewButton"
    >
  >;

export type UpdateVolunteerPayload = Partial<CreateVolunteerPayload>;

/** Error carrying an HTTP status code understood by the global error handler. */
class HttpError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

const DUPLICATE_EMAIL_MESSAGE = "A volunteer with this email already exists";

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: number }).code === 11000;

const isValidationError = (error: unknown): boolean =>
  error instanceof Error && error.name === "ValidationError";

/** Convert raw database/driver errors into safe client-facing errors. */
const toHttpError = (error: unknown): HttpError => {
  if (error instanceof HttpError) {
    return error;
  }

  if (isValidationError(error)) {
    const validationErrors = (error as {
      errors?: Record<string, { message?: string }>;
    }).errors;
    const firstMessage = validationErrors
      ? Object.values(validationErrors)[0]?.message
      : undefined;
    return new HttpError(firstMessage ?? "Invalid volunteer data", 400);
  }

  if (isDuplicateKeyError(error)) {
    return new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
  }

  return new HttpError("Unable to process volunteer request", 500);
};

const ensureValidObjectId = (id: string): void => {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError("Invalid volunteer id", 400);
  }
};

const createVolunteer = async (
  payload: CreateVolunteerPayload,
): Promise<IVolunteer> => {
  try {
    if (!payload || typeof payload !== "object") {
      throw new HttpError("Invalid volunteer payload", 400);
    }

    const email =
      typeof payload.email === "string" ? normalizeEmail(payload.email) : undefined;

    if (email) {
      const existingVolunteer = await Volunteer.findOne({ email }).lean();
      if (existingVolunteer) {
        throw new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
    }

    const volunteer = await Volunteer.create(email ? { ...payload, email } : payload);
    return volunteer;
  } catch (error) {
    throw toHttpError(error);
  }
};

const getAllVolunteers = async (): Promise<IVolunteer[]> => {
  try {
    const volunteers = await Volunteer.find();
    return volunteers;
  } catch (error) {
    throw toHttpError(error);
  }
};

const getVolunteerById = async (id: string): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    const volunteer = await Volunteer.findById(id);
    if (!volunteer) {
      throw new HttpError("Volunteer not found", 404);
    }

    return volunteer;
  } catch (error) {
    throw toHttpError(error);
  }
};

const updateVolunteer = async (
  id: string,
  payload: UpdateVolunteerPayload,
): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    if (!payload || typeof payload !== "object") {
      throw new HttpError("Invalid volunteer payload", 400);
    }

    const update: UpdateVolunteerPayload = { ...payload };
    if (Object.keys(update).length === 0) {
      throw new HttpError("No volunteer fields provided for update", 400);
    }

    if (typeof payload.email === "string") {
      const email = normalizeEmail(payload.email);
      const existingVolunteer = await Volunteer.findOne({
        email,
        _id: { $ne: id },
      }).lean();
      if (existingVolunteer) {
        throw new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
      update.email = email;
    }

    const volunteer = await Volunteer.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!volunteer) {
      throw new HttpError("Volunteer not found", 404);
    }

    return volunteer;
  } catch (error) {
    throw toHttpError(error);
  }
};

const deleteVolunteer = async (id: string): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    const volunteer = await Volunteer.findByIdAndDelete(id);
    if (!volunteer) {
      throw new HttpError("Volunteer not found", 404);
    }

    return volunteer;
  } catch (error) {
    throw toHttpError(error);
  }
};

export const VolunteerService = {
  createVolunteer,
  getAllVolunteers,
  getVolunteerById,
  updateVolunteer,
  deleteVolunteer,
};
