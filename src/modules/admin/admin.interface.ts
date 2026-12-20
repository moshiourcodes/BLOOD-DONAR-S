export interface IAdmin {
  name: string;
  email: string;
  phone: string;
  adminLocation: string;
  adminInformation: string;
  adminStatus: "active" | "inactive";
  editButton: boolean;
  deleteButton: boolean;
  viewButton: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
