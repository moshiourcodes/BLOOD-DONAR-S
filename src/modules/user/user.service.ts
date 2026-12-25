import { AppError } from "../../utils/AppError.js";
import { IUser, type UserRole, type UserStatus } from "./user.interface.js";
import { User } from "./user.model.js";
import type { ListQuery } from "./user.validation.js";

type StoredUser = IUser & { _id: import("mongoose").Types.ObjectId };

/** Safe user projection: never includes credential accounts or secrets. */
const toUserResponse = (doc: StoredUser) => ({
  id: String(doc._id),
  name: doc.name,
  email: doc.email,
  avatar: doc.avatar ?? null,
  role: doc.role,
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
 * Allowed role promotions per §10.2:
 * - Donor → Volunteer
 * - Donor or Volunteer → Admin
 * Demotions and self changes are rejected.
 */
const updateUserRole = async (
  actorId: string,
  targetId: string,
  role: UserRole,
) => {
  if (actorId === targetId) {
    throw new AppError("You cannot change your own role", 400);
  }
  const existing = await findByIdOrThrow(targetId);
  if (existing.role === role) return toUserResponse(existing);

  const allowed =
    (existing.role === "donor" && (role === "volunteer" || role === "admin")) ||
    (existing.role === "volunteer" && role === "admin");

  if (!allowed) {
    throw new AppError(
      "Only Donor → Volunteer, Donor → Admin and Volunteer → Admin are allowed",
      400,
    );
  }

  const updated = await User.findByIdAndUpdate(
    targetId,
    { $set: { role } },
    { new: true, runValidators: true },
  ).lean<StoredUser>();

  if (!updated) throw new AppError("User not found", 404);
  return toUserResponse(updated);
};

export const UserService = {
  getMe,
  updateMe,
  listUsers,
  updateUserStatus,
  updateUserRole,
};
