// Database types for the inventory and order management system

// Enums
export type RoleType = "ADMIN" | "MANAGER" | "USER" | "DEV";
export type MovementType = "IN" | "OUT";
export type ProductionStatusType = "PENDING" | "COMPLETED";

// Profiles
export interface Profile {
  id: string; // UUID
  name: string;
  role: RoleType;
  created_at: string; // ISO timestamp
}

// Clients
export interface Client {
  id: string; // UUID
  name: string;
  logo_url: string | null;
  created_at: string; // ISO timestamp
}

// Weights
export interface Weight {
  id: string; // UUID
  name: string;
  created_at: string; // ISO timestamp
}

// Bag Types
export interface BagType {
  id: string; // UUID
  name: string;
  created_at: string; // ISO timestamp
}

// Inventory Movements
export interface InventoryMovement {
  id: string; // UUID
  client_id: string; // UUID
  weight_id: string; // UUID
  bag_type_id: string; // UUID
  type: MovementType;
  quantity: number;
  invoice: string | null;
  observations: string | null;
  movement_date: string; // ISO timestamp
}

// Orders
export interface Order {
  id: string; // UUID
  client_id: string; // UUID
  weight_id: string; // UUID
  bag_type_id: string; // UUID
  oic: string | null;
  quantity: number;
  order_date: string; // ISO timestamp
  delivery_date: string | null; // ISO timestamp — data prevista de entrega
  delivered_at: string | null; // ISO timestamp — quando foi efetivamente entregue
  is_billed: boolean;
  billed_nf: string | null;
  billed_at: string | null; // ISO timestamp — quando foi cobrado
  email: string | null;
  notes: string | null;
  artwork_urls: string[];
  production_photo_urls: string[];
  production_status: ProductionStatusType;
  production_completed_at: string | null; // ISO timestamp — quando produção foi concluída
}

// Consolidated Inventory View
export interface ConsolidatedInventory {
  client_id: string; // UUID
  client_name: string;
  weight_id: string; // UUID
  weight_name: string;
  bag_type_id: string; // UUID
  bag_type_name: string;
  total_in: number;
  total_out: number;
  current_balance: number;
}

// Insert types (omit auto-generated fields)
export type ClientInsert = Omit<Client, "id" | "created_at">;
export type WeightInsert = Omit<Weight, "id" | "created_at">;
export type BagTypeInsert = Omit<BagType, "id" | "created_at">;
export type InventoryMovementInsert = Omit<InventoryMovement, "id">;
export type OrderInsert = Omit<Order, "id">;

// Update types (partial of insert types)
export type ClientUpdate = Partial<ClientInsert>;
export type WeightUpdate = Partial<WeightInsert>;
export type BagTypeUpdate = Partial<BagTypeInsert>;
export type InventoryMovementUpdate = Partial<InventoryMovementInsert>;
export type OrderUpdate = Partial<OrderInsert>;
