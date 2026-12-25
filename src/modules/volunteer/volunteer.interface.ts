import type { Types } from "mongoose";

export interface IVolunteer {
  /** Link to the Better Auth user in the `user` collection. */
  userId?: Types.ObjectId | string;
  name: string;
  email: string;
  phone: string;
  volunteerLocation: string;
  volunteerInformation: string;
  volunteerStatus: "pending" | "approved" | "rejected";
  editButton?: boolean;
  deleteButton?: boolean;
  viewButton?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
