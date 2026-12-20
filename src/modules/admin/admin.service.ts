import mongoose from "mongoose";
import { IAdmin } from "./admin.interface.js";
import { Admin } from "./admin.model.js";

export type CreateAdminPayload = Pick<
  IAdmin,
  "name" | "email" | "phone" | "adminLocation" | "adminInformation"
> &
  Partial<
    Pick<IAdmin, "adminStatus" | "editButton" | "deleteButton" | "viewButton">
  >;

export type UpdateAdminPayload = Partial<CreateAdminPayload>;

/** Error carrying an HTTP status code understood by the global error handler. */
class HttpError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

const DUPLICATE_EMAIL_MESSAGE = "An admin with this email already exists";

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
    return new HttpError(firstMessage ?? "Invalid admin data", 400);
  }

  if (isDuplicateKeyError(error)) {
    return new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
  }

  return new HttpError("Unable to process admin request", 500);
};

const ensureValidObjectId = (id: string): void => {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError("Invalid admin id", 400);
  }
};

const createAdmin = async (payload: CreateAdminPayload): Promise<IAdmin> => {
  try {
    if (!payload || typeof payload !== "object") {
      throw new HttpError("Invalid admin payload", 400);
    }

    const email =
      typeof payload.email === "string" ? normalizeEmail(payload.email) : undefined;

    if (email) {
      const existingAdmin = await Admin.findOne({ email }).lean();
      if (existingAdmin) {
        throw new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
    }

    const admin = await Admin.create(email ? { ...payload, email } : payload);
    return admin;
  } catch (error) {
    throw toHttpError(error);
  }
};

const getAllAdmins = async (): Promise<IAdmin[]> => {
  try {
    const admins = await Admin.find();
    return admins;
  } catch (error) {
    throw toHttpError(error);
  }
};

const getAdminById = async (id: string): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    const admin = await Admin.findById(id);
    if (!admin) {
      throw new HttpError("Admin not found", 404);
    }

    return admin;
  } catch (error) {
    throw toHttpError(error);
  }
};

const updateAdmin = async (
  id: string,
  payload: UpdateAdminPayload,
): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    if (!payload || typeof payload !== "object") {
      throw new HttpError("Invalid admin payload", 400);
    }

    const update: UpdateAdminPayload = { ...payload };
    if (Object.keys(update).length === 0) {
      throw new HttpError("No admin fields provided for update", 400);
    }

    if (typeof payload.email === "string") {
      const email = normalizeEmail(payload.email);
      const existingAdmin = await Admin.findOne({
        email,
        _id: { $ne: id },
      }).lean();
      if (existingAdmin) {
        throw new HttpError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
      update.email = email;
    }

    const admin = await Admin.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!admin) {
      throw new HttpError("Admin not found", 404);
    }

    return admin;
  } catch (error) {
    throw toHttpError(error);
  }
};

const deleteAdmin = async (id: string): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    const admin = await Admin.findByIdAndDelete(id);
    if (!admin) {
      throw new HttpError("Admin not found", 404);
    }

    return admin;
  } catch (error) {
    throw toHttpError(error);
  }
};

export const AdminService = {
  createAdmin,
  getAllAdmins,
  getAdminById,
  updateAdmin,
  deleteAdmin,
};
