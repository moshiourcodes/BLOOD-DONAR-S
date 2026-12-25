import mongoose from "mongoose";

import { provisionVolunteerAuthIdentity } from "../../config/volunteerProvisioning.js";
import { AppError } from "../../utils/AppError.js";
import { User } from "../user/user.model.js";
import { IVolunteer } from "./volunteer.interface.js";
import { Volunteer } from "./volunteer.model.js";
import type { CreateVolunteerInput } from "./volunteer.validation.js";

export type CreateVolunteerPayload = CreateVolunteerInput;
export type UpdateVolunteerPayload = Partial<
  Omit<IVolunteer, "userId" | "password">
>;

export interface ProvisionExistingVolunteerInput {
  name?: string;
  email: string;
  password: string;
}

/** Never return credentials or Mongoose internals in API responses. */
const sanitizeVolunteer = (volunteer: IVolunteer): IVolunteer => {
  const withToObject = volunteer as IVolunteer & {
    toObject?: () => IVolunteer & {
      password?: string;
      passwordHash?: string;
    };
  };
  const plain =
    typeof withToObject.toObject === "function"
      ? withToObject.toObject()
      : (withToObject as IVolunteer & {
          password?: string;
          passwordHash?: string;
        });
  const {
    password: _password,
    passwordHash: _passwordHash,
    ...safe
  } = plain;
  return safe;
};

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
const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) {
    return error;
  }

  if (isValidationError(error)) {
    const validationErrors = (error as {
      errors?: Record<string, { message?: string }>;
    }).errors;
    const firstMessage = validationErrors
      ? Object.values(validationErrors)[0]?.message
      : undefined;
    return new AppError(firstMessage ?? "Invalid volunteer data", 400);
  }

  if (isDuplicateKeyError(error)) {
    return new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
  }

  return new AppError("Unable to process volunteer request", 500);
};

const ensureValidObjectId = (id: string): void => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid volunteer id", 400);
  }
};

const rollbackAuthIdentity = async (userId: string): Promise<void> => {
  if (!mongoose.isValidObjectId(userId)) return;
  const id = new mongoose.Types.ObjectId(userId);
  await mongoose.connection.db
    ?.collection("account")
    .deleteMany({ userId: id })
    .catch(() => undefined);
  await mongoose.connection.db
    ?.collection("session")
    .deleteMany({ userId: id })
    .catch(() => undefined);
  await User.findByIdAndDelete(id).catch(() => undefined);
};

const createVolunteer = async (
  payload: CreateVolunteerPayload,
): Promise<IVolunteer> => {
  try {
    if (!payload || typeof payload !== "object") {
      throw new AppError("Invalid volunteer payload", 400);
    }

    const email = normalizeEmail(payload.email);
    const [existingVolunteer, existingUser] = await Promise.all([
      Volunteer.findOne({ email }).lean(),
      User.findOne({ email }).lean(),
    ]);
    if (existingVolunteer || existingUser) {
      throw new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
    }

    // Provision Better Auth identity first; credentials are hashed and stored
    // by Better Auth in its `account` collection.
    const provisioned = await provisionVolunteerAuthIdentity({
      name: payload.name,
      email,
      password: payload.password,
    });
    if (provisioned.role !== "volunteer" || provisioned.status !== "active") {
      await rollbackAuthIdentity(provisioned.userId);
      throw new AppError("Unable to provision volunteer credentials", 500);
    }

    const { password: _password, ...profileFields } = payload;
    try {
      const volunteer = await Volunteer.create({
        ...profileFields,
        email,
        userId: new mongoose.Types.ObjectId(provisioned.userId),
      });
      return sanitizeVolunteer(volunteer);
    } catch (error) {
      await rollbackAuthIdentity(provisioned.userId);
      throw error;
    }
  } catch (error) {
    throw toAppError(error);
  }
};

/**
 * Trusted setup: link an existing Volunteer profile to a Better Auth volunteer
 * identity, provisioning one only if it does not exist yet. Idempotent.
 */
const linkOrProvisionExistingVolunteer = async (
  input: ProvisionExistingVolunteerInput,
): Promise<IVolunteer> => {
  const email = normalizeEmail(input.email);
  const volunteer = await Volunteer.findOne({ email });
  if (!volunteer) {
    throw new AppError("Volunteer profile not found", 404);
  }

  const existingUser = await User.findOne({ email }).lean();
  let userId: string;

  if (existingUser) {
    if (existingUser.role !== "volunteer") {
      throw new AppError("Existing account does not have the volunteer role", 409);
    }
    userId = String(existingUser._id);
    const credential = await mongoose.connection.db
      ?.collection("account")
      .findOne({ userId: existingUser._id, providerId: "credential" });
    if (!credential?.password) {
      throw new AppError(
        "Existing volunteer account has no Better Auth credentials; provision credentials before linking",
        409,
      );
    }
  } else {
    const provisioned = await provisionVolunteerAuthIdentity({
      name: input.name || volunteer.name,
      email,
      password: input.password,
    });
    userId = provisioned.userId;
  }

  if (!volunteer.userId) {
    volunteer.userId = new mongoose.Types.ObjectId(userId);
    await volunteer.save();
  } else if (String(volunteer.userId) !== userId) {
    throw new AppError("Volunteer profile is linked to a different account", 409);
  }

  return sanitizeVolunteer(volunteer);
};

/** Retrieve only the volunteer profile linked to the authenticated user's ID. */
const getVolunteerProfileForUser = async (
  userId: string,
): Promise<IVolunteer> => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError("Invalid user id", 400);
  }

  const volunteer = await Volunteer.findOne({ userId }).lean();
  if (!volunteer) {
    throw new AppError("Volunteer profile not found", 404);
  }
  return sanitizeVolunteer(volunteer);
};

const getAllVolunteers = async (): Promise<IVolunteer[]> => {
  try {
    const volunteers = await Volunteer.find();
    return volunteers.map(sanitizeVolunteer);
  } catch (error) {
    throw toAppError(error);
  }
};

const getVolunteerById = async (id: string): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    const volunteer = await Volunteer.findById(id);
    if (!volunteer) {
      throw new AppError("Volunteer not found", 404);
    }

    return sanitizeVolunteer(volunteer);
  } catch (error) {
    throw toAppError(error);
  }
};

const updateVolunteer = async (
  id: string,
  payload: UpdateVolunteerPayload,
): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    if (!payload || typeof payload !== "object") {
      throw new AppError("Invalid volunteer payload", 400);
    }

    const update: Record<string, unknown> = { ...payload };
    delete update.userId;
    delete update.password;
    delete update.passwordHash;
    if (Object.keys(update).length === 0) {
      throw new AppError("No volunteer fields provided for update", 400);
    }

    if (typeof update.email === "string") {
      const email = normalizeEmail(update.email);
      const existingVolunteer = await Volunteer.findOne({
        email,
        _id: { $ne: id },
      }).lean();
      if (existingVolunteer) {
        throw new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
      update.email = email;
    }

    const volunteer = await Volunteer.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!volunteer) {
      throw new AppError("Volunteer not found", 404);
    }

    return sanitizeVolunteer(volunteer);
  } catch (error) {
    throw toAppError(error);
  }
};

const deleteVolunteer = async (id: string): Promise<IVolunteer> => {
  try {
    ensureValidObjectId(id);

    const volunteer = await Volunteer.findByIdAndDelete(id);
    if (!volunteer) {
      throw new AppError("Volunteer not found", 404);
    }

    return sanitizeVolunteer(volunteer);
  } catch (error) {
    throw toAppError(error);
  }
};

export const VolunteerService = {
  createVolunteer,
  linkOrProvisionExistingVolunteer,
  getVolunteerProfileForUser,
  getAllVolunteers,
  getVolunteerById,
  updateVolunteer,
  deleteVolunteer,
};
