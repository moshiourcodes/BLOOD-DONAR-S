import { AppError } from "../../utils/AppError.js";
import {
  isNormalRole,
  type IUser,
  type NormalRole,
  type UserRole,
  type UserStatus,
} from "./user.interface.js";
import { User } from "./user.model.js";
import type { ListQuery, RoleChangeInput } from "./user.validation.js";

type StoredUser = IUser & { _id: import("mongoose").Types.ObjectId };

/**
 * Serialize admin-privilege removals in this process so two simultaneous
 * requests cannot both pass the last-admin check. Combined with the conditional
 * update and post-update verification below, this keeps at least one admin
 * without requiring a replica-set transaction.
 */
let adminRemovalQueue: Promise<unknown> = Promise.resolve();
const withAdminRemovalLock = <T>(task: () => Promise<T>): Promise<T> => {
  const run = adminRemovalQueue.then(task, task);
  adminRemovalQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
};

/** Safe user projection: never includes credential accounts or secrets. */
const toUserResponse = (doc: StoredUser) => ({
  id: String(doc._id),
  name: doc.name,
  email: doc.email,
  avatar: doc.avatar ?? null,
  role: doc.role,
  baseRole: doc.baseRole ?? null,
  status: doc.status,
  bloodGroup: doc.bloodGroup ?? null,
  district: doc.district ?? null,
  upazila: doc.upazila ?? null,
  createdAt: doc.createdAt,
});

const findByIdOrThrow = async (id: string): Promise<StoredUser> => {
  const doc = await User.findById(id).lean<StoredUser>();
  if (!doc) throw new AppError("User not found", 404);
  return doc;
};

const getMe = async (userId: string) =>
  toUserResponse(await findByIdOrThrow(userId));

const updateMe = async (
  userId: string,
  update: Record<string, string | null>,
) => {
  const existing = await findByIdOrThrow(userId);
  if (existing.status === "blocked") {
    throw new AppError("Blocked accounts cannot edit their profile", 403);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: update },
    { new: true, runValidators: true },
  ).lean<StoredUser>();

  if (!updated) throw new AppError("User not found", 404);
  return toUserResponse(updated);
};

const listUsers = async (query: ListQuery) => {
  const filter: { status?: UserStatus } = {};
  if (query.status) filter.status = query.status;
  const docs = await User.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .lean<StoredUser[]>();
  return docs.map(toUserResponse);
};

const updateUserStatus = async (
  actorId: string,
  targetId: string,
  status: UserStatus,
) => {
  if (actorId === targetId) {
    throw new AppError("You cannot change your own account status", 400);
  }
  const existing = await findByIdOrThrow(targetId);
  if (existing.role === "admin") {
    throw new AppError("Administrator accounts cannot be blocked", 409);
  }
  if (existing.status === status) return toUserResponse(existing);

  const updated = await User.findByIdAndUpdate(
    targetId,
    { $set: { status } },
    { new: true, runValidators: true },
  ).lean<StoredUser>();

  if (!updated) throw new AppError("User not found", 404);
  return toUserResponse(updated);
};

/**
 * Remove Admin privileges and restore the user's original role.
 * A Volunteer with Admin privileges is restored to Volunteer, never Donor.
 * Guards against self-removal and removing the last administrator.
 */
const removeAdminRole = async (
  actorId: string,
  targetId: string,
): Promise<ReturnType<typeof toUserResponse>> =>
  withAdminRemovalLock(async () => {
    if (actorId === targetId) {
      throw new AppError("You cannot remove your own admin privileges", 400);
    }

    const existing = await findByIdOrThrow(targetId);
    if (existing.role !== "admin") {
      throw new AppError("User does not hold the admin role", 409);
    }

    const adminCount = await User.countDocuments({ role: "admin" });
    if (adminCount <= 1) {
      throw new AppError("Cannot remove the last administrator", 409);
    }

    const restoredRole: NormalRole =
      existing.baseRole === "volunteer" ? "volunteer" : "donor";

    // Conditional update prevents a concurrent role change from being overwritten.
    const updated = await User.findOneAndUpdate(
      { _id: targetId, role: "admin" },
      { $set: { role: restoredRole }, $unset: { baseRole: "" } },
      { new: true, runValidators: true },
    ).lean<StoredUser>();
    if (!updated) {
      throw new AppError("User does not hold the admin role", 409);
    }

    // Compensating check for cross-process races without requiring a
    // replica-set transaction: never let the last administrator be removed.
    const remainingAdmins = await User.countDocuments({ role: "admin" });
    if (remainingAdmins === 0) {
      await User.findOneAndUpdate(
        { _id: targetId, role: restoredRole },
        {
          $set: {
            role: "admin",
            ...(existing.baseRole ? { baseRole: existing.baseRole } : {}),
          },
        },
      ).catch(() => undefined);
      throw new AppError("Cannot remove the last administrator", 409);
    }

    return toUserResponse(updated);
  });

/**
 * Admin-only role management for the three supported roles:
 * - Donor ↔ Volunteer (normal role change, `baseRole` cleared)
 * - Donor or Volunteer → Admin (`baseRole` stores the original role)
 * - Admin → original Donor/Volunteer via `{ removeRole: "admin" }`
 */
const updateUserRole = async (
  actorId: string,
  targetId: string,
  input: RoleChangeInput,
) => {
  if (input.type === "remove") {
    return removeAdminRole(actorId, targetId);
  }

  const existing = await findByIdOrThrow(targetId);
  const role: UserRole = input.role;
  if (existing.role === role) return toUserResponse(existing);

  if (actorId === targetId) {
    throw new AppError("You cannot change your own role", 400);
  }

  // Admin privileges are removed through removeRole so the stored baseRole is
  // restored instead of blindly assigning a normal role.
  if (existing.role === "admin") {
    throw new AppError(
      "Use removeRole to remove admin privileges and restore the original role",
      400,
    );
  }

  if (!isNormalRole(existing.role)) {
    throw new AppError("Unsupported user role", 400);
  }

  if (isNormalRole(role)) {
    // Donor ↔ Volunteer: keep baseRole unset so later admin promotion stores
    // the correct current role.
    const updated = await User.findOneAndUpdate(
      { _id: targetId, role: existing.role },
      { $set: { role }, $unset: { baseRole: "" } },
      { new: true, runValidators: true },
    ).lean<StoredUser>();
    if (!updated) {
      throw new AppError("User role changed concurrently; please retry", 409);
    }
    return toUserResponse(updated);
  }

  // Promote Donor or Volunteer to Admin; preserve original role in `baseRole`.
  if (existing.status !== "active") {
    throw new AppError("Only active users can be promoted to admin", 409);
  }

  const baseRole: NormalRole = existing.role;

  const updated = await User.findOneAndUpdate(
    { _id: targetId, role: existing.role },
    { $set: { role: "admin", baseRole } },
    { new: true, runValidators: true },
  ).lean<StoredUser>();

  if (!updated) {
    throw new AppError("User role changed concurrently; please retry", 409);
  }
  return toUserResponse(updated);
};

export const UserService = {
  getMe,
  updateMe,
  listUsers,
  updateUserStatus,
  updateUserRole,
};
