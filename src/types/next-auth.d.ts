import type { UserRole } from "@prisma/client";
import type { DefaultSession } from "next-auth";
import "next-auth";

declare module "next-auth" {
  interface User {
    tenantId: string;
    tenantName: string;
    role: UserRole;
  }

  interface Session {
    user: {
      id: string;
      tenantId: string;
      tenantName: string;
      role: UserRole;
    } & NonNullable<DefaultSession["user"]>;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    tenantId?: string;
    tenantName?: string;
    role?: UserRole;
  }
}
