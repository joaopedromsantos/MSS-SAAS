import { z } from "zod";

// Enum schemas
export const roleTypeSchema = z.enum(["ADMIN", "MANAGER", "USER"]);
export const movementTypeSchema = z.enum(["IN", "OUT"]);
export const productionStatusTypeSchema = z.enum(["PENDING", "COMPLETED"]);

// Client schemas
export const createClientSchema = z.object({
  name: z.string().min(1, "Client name is required").trim(),
  logo_url: z.string().url().optional().nullable(),
});

export const updateClientSchema = z.object({
  name: z.string().min(1, "Client name is required").trim(),
  logo_url: z.string().url().optional().nullable(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;

// Weight schemas
export const createWeightSchema = z.object({
  name: z
    .string()
    .min(1, "Weight is required")
    .regex(/^\d+$/, "Weight must be a number"),
});

export const updateWeightSchema = z.object({
  name: z
    .string()
    .min(1, "Weight is required")
    .regex(/^\d+$/, "Weight must be a number"),
});

export type CreateWeightInput = z.infer<typeof createWeightSchema>;
export type UpdateWeightInput = z.infer<typeof updateWeightSchema>;

// BagType schemas
export const createBagTypeSchema = z.object({
  name: z.string().min(1, "Bag type name is required").trim(),
});

export const updateBagTypeSchema = z.object({
  name: z.string().min(1, "Bag type name is required").trim(),
});

export type CreateBagTypeInput = z.infer<typeof createBagTypeSchema>;
export type UpdateBagTypeInput = z.infer<typeof updateBagTypeSchema>;

// Inventory Movement schemas
export const createInventoryMovementSchema = z.object({
  client_id: z.uuid("Invalid client ID"),
  weight_id: z.uuid("Invalid weight ID"),
  bag_type_id: z.uuid("Invalid bag type ID"),
  type: movementTypeSchema,
  quantity: z.number().int().positive("Quantity must be greater than 0"),
  invoice: z.string().trim().optional().nullable(),
  observations: z.string().trim().optional().nullable(),
  movement_date: z.string().datetime().optional(),
});

export const updateInventoryMovementSchema = z.object({
  client_id: z.uuid("Invalid client ID").optional(),
  weight_id: z.uuid("Invalid weight ID").optional(),
  bag_type_id: z.uuid("Invalid bag type ID").optional(),
  type: movementTypeSchema.optional(),
  quantity: z
    .number()
    .int()
    .positive("Quantity must be greater than 0")
    .optional(),
  invoice: z.string().trim().optional().nullable(),
  observations: z.string().trim().optional().nullable(),
  movement_date: z.string().datetime().optional(),
});

export type CreateInventoryMovementInput = z.infer<
  typeof createInventoryMovementSchema
>;
export type UpdateInventoryMovementInput = z.infer<
  typeof updateInventoryMovementSchema
>;

// Order schemas
export const createOrderSchema = z.object({
  client_id: z.uuid("Invalid client ID"),
  weight_id: z.uuid("Invalid weight ID"),
  bag_type_id: z.uuid("Invalid bag type ID"),
  oic: z.string().trim().optional().nullable(),
  quantity: z.number().int().positive("Quantity must be greater than 0"),
  order_date: z.string().datetime().optional(),
  delivery_date: z.string().datetime().optional().nullable(),
  delivered_at: z.string().datetime().optional().nullable(),
  is_billed: z.boolean().optional().default(false),
  billed_nf: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  artwork_urls: z
    .array(z.string().url("Invalid URL format"))
    .optional()
    .default([]),
  production_photo_urls: z
    .array(z.string().url("Invalid URL format"))
    .optional()
    .default([]),
  production_status: productionStatusTypeSchema.optional().default("PENDING"),
});

export const updateOrderSchema = z.object({
  client_id: z.uuid("Invalid client ID").optional(),
  weight_id: z.uuid("Invalid weight ID").optional(),
  bag_type_id: z.uuid("Invalid bag type ID").optional(),
  oic: z.string().trim().optional().nullable(),
  quantity: z
    .number()
    .int()
    .positive("Quantity must be greater than 0")
    .optional(),
  order_date: z.string().datetime().optional(),
  delivery_date: z.string().datetime().optional().nullable(),
  delivered_at: z.string().datetime().optional().nullable(),
  is_billed: z.boolean().optional(),
  billed_nf: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  artwork_urls: z.array(z.string().url("Invalid URL format")).optional(),
  production_photo_urls: z
    .array(z.string().url("Invalid URL format"))
    .optional(),
  production_status: productionStatusTypeSchema.optional(),
});

export const updateProductionStatusSchema = z.object({
  production_status: productionStatusTypeSchema,
  production_photo_urls: z
    .array(z.string().url("Invalid URL format"))
    .optional(),
  production_completed_at: z.string().datetime().optional().nullable(),
});

export const updateDeliveryStatusSchema = z.object({
  delivered_at: z.string().datetime().optional().nullable(),
});

export const updateBillingStatusSchema = z.object({
  order_ids: z
    .array(z.uuid("Invalid order ID"))
    .min(1, "At least one order ID is required"),
  is_billed: z.boolean(),
  billed_nf: z.string().trim().optional().nullable(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type UpdateProductionStatusInput = z.infer<
  typeof updateProductionStatusSchema
>;
export type UpdateBillingStatusInput = z.infer<
  typeof updateBillingStatusSchema
>;
export type UpdateDeliveryStatusInput = z.infer<
  typeof updateDeliveryStatusSchema
>;
