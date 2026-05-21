import type { RoleType } from "@/types/database";

export type Capability =
  | "settings.manage"
  | "inventory.manage"
  | "orders.create"
  | "orders.delete"
  | "orders.edit"
  | "orders.production"
  | "orders.deliver"
  | "finance.manage"
  | "logs.read"
  | "users.manage";

const matrix: Record<Capability, RoleType[]> = {
  "settings.manage": ["ADMIN", "DEV"],
  "inventory.manage": ["ADMIN", "MANAGER", "DEV"],
  "orders.create": ["ADMIN", "MANAGER", "DEV"],
  "orders.delete": ["ADMIN", "MANAGER", "DEV"],
  "orders.edit": ["ADMIN", "MANAGER", "DEV"],
  "orders.production": ["ADMIN", "MANAGER", "USER", "DEV"],
  "orders.deliver": ["ADMIN", "MANAGER", "USER", "DEV"],
  "finance.manage": ["ADMIN", "MANAGER", "DEV"],
  "logs.read": ["DEV"],
  "users.manage": ["ADMIN", "DEV"],
};

export function can(role: RoleType, cap: Capability): boolean {
  return matrix[cap].includes(role);
}

export const ROLE_LABELS: Record<RoleType, string> = {
  ADMIN: "Administrador",
  MANAGER: "Gerente",
  USER: "Produção",
  DEV: "Dev",
};
