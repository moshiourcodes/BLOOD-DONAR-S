import type { Types } from "mongoose";

export interface IAdmin {
  /** Link to the Better Auth user in the `user` collection. */
  userId?: Types.ObjectId | string;
  name: string;
  email: string;
  /** Salted scrypt hash, never a plaintext password. */
  passwordHash?: string;
  phone?: string;
  adminLocation?: string;
  adminInformation?: string;
  adminStatus: "active" | "inactive";
  editButton: boolean;
  deleteButton: boolean;
  viewButton: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateAdminInput {
  name: string;
  email: string;
  password: string;
  adminStatus: "active" | "inactive";
  phone?: string;
  adminLocation?: string;
  adminInformation?: string;
}
