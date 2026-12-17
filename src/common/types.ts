import { Role } from "../generated/prisma/client";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}
