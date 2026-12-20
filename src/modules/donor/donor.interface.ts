import { Types } from "mongoose";

export interface IDonor {
  [x: string]: unknown;
  name: string;
  donarLocation: string;
  bloodGroup: string;
  donationDate: Date;
  donationStatus: "pending" | "inprogress" | "done" | "canceled";
  donorInformation: string;
  editButton?: boolean;
  deleteButton?: boolean;
  viewButton?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
