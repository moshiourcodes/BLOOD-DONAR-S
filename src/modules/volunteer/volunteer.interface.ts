export interface IVolunteer {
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
