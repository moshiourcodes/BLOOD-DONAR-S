import mongoose from "mongoose";

import { provisionAdminAuthIdentity } from "../../config/adminProvisioning.js";
import { AppError } from "../../utils/AppError.js";
import { User } from "../user/user.model.js";
import { IAdmin, type CreateAdminInput } from "./admin.interface.js";
import { Admin } from "./admin.model.js";

/** Never return the password hash or Mongoose internals in API responses. */
const sanitizeAdmin = (admin: IAdmin): IAdmin => {
  const withToObject = admin as IAdmin & {
    toObject?: () => IAdmin & { passwordHash?: string };
  };
  const plain =
    typeof withToObject.toObject === "function"
      ? withToObject.toObject()
      : (withToObject as IAdmin & { passwordHash?: string });
  const { passwordHash: _passwordHash, ...safe } = plain;
  return safe;
};

export type CreateAdminPayload = CreateAdminInput;

export type UpdateAdminPayload = Partial<CreateAdminPayload>;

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
    return new AppError(firstMessage ?? "Invalid admin data", 400);
  }

  if (isDuplicateKeyError(error)) {
    return new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
  }

  return new AppError("Unable to process admin request", 500);
};

const ensureValidObjectId = (id: string): void => {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid admin id", 400);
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

const createAdmin = async (payload: CreateAdminPayload): Promise<IAdmin> => {
  try {
    if (!payload || typeof payload !== "object") {
      throw new AppError("Invalid admin payload", 400);
    }

    const email = normalizeEmail(payload.email);
    const [existingAdmin, existingUser] = await Promise.all([
      Admin.findOne({ email }).lean(),
      User.findOne({ email }).lean(),
    ]);
    if (existingAdmin || existingUser) {
      throw new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
    }

    // Provision Better Auth identity first; credentials are hashed and stored
    // by Better Auth in its `account` collection.
    const { userId } = await provisionAdminAuthIdentity({
      name: payload.name,
      email,
      password: payload.password,
    });

    try {
      const admin = await Admin.create({
        userId: new mongoose.Types.ObjectId(userId),
        name: payload.name,
        email,
        adminStatus: payload.adminStatus,
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        ...(payload.adminLocation !== undefined
          ? { adminLocation: payload.adminLocation }
          : {}),
        ...(payload.adminInformation !== undefined
          ? { adminInformation: payload.adminInformation }
          : {}),
      });
      return sanitizeAdmin(admin);
    } catch (error) {
      await rollbackAuthIdentity(userId);
      throw error;
    }
  } catch (error) {
    throw toAppError(error);
  }
};

/**
 * Trusted setup: link an existing Admin profile to a Better Auth admin
 * identity, provisioning one only if it does not exist yet. Idempotent.
 */
const linkOrProvisionExistingAdmin = async (
  input: CreateAdminInput,
): Promise<IAdmin> => {
  const email = normalizeEmail(input.email);
  const admin = await Admin.findOne({ email });
  if (!admin) {
    throw new AppError("Admin profile not found", 404);
  }

  const existingUser = await User.findOne({ email }).lean();
  let userId: string;

  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new AppError("Existing account does not have the admin role", 409);
    }
    userId = String(existingUser._id);
    const credential = await mongoose.connection.db
      ?.collection("account")
      .findOne({ userId: existingUser._id, providerId: "credential" });
    if (!credential?.password) {
      throw new AppError(
        "Existing admin account has no Better Auth credentials; provision credentials before linking",
        409,
      );
    }
  } else {
    const provisioned = await provisionAdminAuthIdentity({
      name: admin.name || input.name,
      email,
      password: input.password,
    });
    userId = provisioned.userId;
  }

  if (!admin.userId) {
    admin.userId = new mongoose.Types.ObjectId(userId);
    await admin.save();
  } else if (String(admin.userId) !== userId) {
    throw new AppError("Admin profile is linked to a different account", 409);
  }

  return sanitizeAdmin(admin);
};

const getAllAdmins = async (): Promise<IAdmin[]> => {
  try {
    const admins = await Admin.find();
    return admins.map(sanitizeAdmin);
  } catch (error) {
    throw toAppError(error);
  }
};

const getAdminById = async (id: string): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    const admin = await Admin.findById(id);
    if (!admin) {
      throw new AppError("Admin not found", 404);
    }

    return sanitizeAdmin(admin);
  } catch (error) {
    throw toAppError(error);
  }
};

const updateAdmin = async (
  id: string,
  payload: UpdateAdminPayload,
): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    if (!payload || typeof payload !== "object") {
      throw new AppError("Invalid admin payload", 400);
    }

    const update: UpdateAdminPayload = { ...payload };
    delete (update as Record<string, unknown>).password;
    if (Object.keys(update).length === 0) {
      throw new AppError("No admin fields provided for update", 400);
    }

    if (typeof payload.email === "string") {
      const email = normalizeEmail(payload.email);
      const existingAdmin = await Admin.findOne({
        email,
        _id: { $ne: id },
      }).lean();
      if (existingAdmin) {
        throw new AppError(DUPLICATE_EMAIL_MESSAGE, 409);
      }
      update.email = email;
    }

    const admin = await Admin.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!admin) {
      throw new AppError("Admin not found", 404);
    }

    return sanitizeAdmin(admin);
  } catch (error) {
    throw toAppError(error);
  }
};

const deleteAdmin = async (id: string): Promise<IAdmin> => {
  try {
    ensureValidObjectId(id);

    const admin = await Admin.findByIdAndDelete(id);
    if (!admin) {
      throw new AppError("Admin not found", 404);
    }

    return sanitizeAdmin(admin);
  } catch (error) {
    throw toAppError(error);
  }
};

export const AdminService = {
  createAdmin,
  linkOrProvisionExistingAdmin,
  getAllAdmins,
  getAdminById,
  updateAdmin,
  deleteAdmin,
};
