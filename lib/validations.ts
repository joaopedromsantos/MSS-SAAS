import { z } from "zod";
import { OIC_ERROR, OIC_REGEX } from "@/lib/oic";

// Mensagens padrão do Zod em português.
z.config(z.locales.pt());

// Enum schemas
export const roleTypeSchema = z.enum(["DEV", "ADMIN", "MANAGER", "USER"]);
export const movementTypeSchema = z.enum(["IN", "OUT"]);
export const productionStatusTypeSchema = z.enum(["PENDING", "COMPLETED"]);

// Client schemas
export const createClientSchema = z.object({
  name: z.string().min(1, "Informe o nome do cliente").trim(),
  logo_url: z.string().url().optional().nullable(),
});

export const updateClientSchema = z.object({
  name: z.string().min(1, "Informe o nome do cliente").trim(),
  logo_url: z.string().url().optional().nullable(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;

// Weight schemas
export const createWeightSchema = z.object({
  name: z
    .string()
    .min(1, "Informe o peso")
    .regex(/^\d+$/, "O peso deve ser um número"),
});

export const updateWeightSchema = z.object({
  name: z
    .string()
    .min(1, "Informe o peso")
    .regex(/^\d+$/, "O peso deve ser um número"),
});

export type CreateWeightInput = z.infer<typeof createWeightSchema>;
export type UpdateWeightInput = z.infer<typeof updateWeightSchema>;

// BagType schemas
export const createBagTypeSchema = z.object({
  name: z.string().min(1, "Informe o nome do tipo de saca").trim(),
});

export const updateBagTypeSchema = z.object({
  name: z.string().min(1, "Informe o nome do tipo de saca").trim(),
});

export type CreateBagTypeInput = z.infer<typeof createBagTypeSchema>;
export type UpdateBagTypeInput = z.infer<typeof updateBagTypeSchema>;

// Inventory Movement schemas
export const createInventoryMovementSchema = z.object({
  client_id: z.uuid("Selecione um cliente"),
  weight_id: z.uuid("Selecione um peso"),
  bag_type_id: z.uuid("Selecione um tipo de saca"),
  type: movementTypeSchema,
  quantity: z.number({ error: "Informe a quantidade" }).int().positive("A quantidade deve ser maior que 0"),
  invoice: z.string().trim().optional().nullable(),
  observations: z.string().trim().optional().nullable(),
  movement_date: z.string().datetime().optional(),
});

export const updateInventoryMovementSchema = z.object({
  client_id: z.uuid("Selecione um cliente").optional(),
  weight_id: z.uuid("Selecione um peso").optional(),
  bag_type_id: z.uuid("Selecione um tipo de saca").optional(),
  type: movementTypeSchema.optional(),
  quantity: z
    .number({ error: "Informe a quantidade" })
    .int()
    .positive("A quantidade deve ser maior que 0")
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
  client_id: z.uuid("Selecione um cliente"),
  weight_id: z.uuid("Selecione um peso"),
  bag_type_id: z.uuid("Selecione um tipo de saca"),
  oic: z.string().trim().regex(OIC_REGEX, OIC_ERROR).optional().nullable(),
  quantity: z.number({ error: "Informe a quantidade" }).int().positive("A quantidade deve ser maior que 0"),
  order_date: z.string().datetime().optional(),
  delivery_date: z.string().datetime().optional().nullable(),
  delivered_at: z.string().datetime().optional().nullable(),
  is_billed: z.boolean().optional().default(false),
  billed_nf: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  artwork_urls: z
    .array(z.string().url("URL inválida"))
    .optional()
    .default([]),
  production_photo_urls: z
    .array(z.string().url("URL inválida"))
    .optional()
    .default([]),
  production_status: productionStatusTypeSchema.optional().default("PENDING"),
});

export const updateOrderSchema = z.object({
  client_id: z.uuid("Selecione um cliente").optional(),
  weight_id: z.uuid("Selecione um peso").optional(),
  bag_type_id: z.uuid("Selecione um tipo de saca").optional(),
  oic: z.string().trim().regex(OIC_REGEX, OIC_ERROR).optional().nullable(),
  quantity: z
    .number({ error: "Informe a quantidade" })
    .int()
    .positive("A quantidade deve ser maior que 0")
    .optional(),
  order_date: z.string().datetime().optional(),
  delivery_date: z.string().datetime().optional().nullable(),
  delivered_at: z.string().datetime().optional().nullable(),
  production_completed_at: z.string().datetime().optional().nullable(),
  is_billed: z.boolean().optional(),
  billed_nf: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  artwork_urls: z.array(z.string().url("URL inválida")).optional(),
  production_photo_urls: z
    .array(z.string().url("URL inválida"))
    .optional(),
  production_status: productionStatusTypeSchema.optional(),
});

export const updateProductionStatusSchema = z.object({
  production_status: productionStatusTypeSchema,
  production_photo_urls: z
    .array(z.string().url("URL inválida"))
    .optional(),
  production_completed_at: z.string().datetime().optional().nullable(),
});

export const updateDeliveryStatusSchema = z.object({
  delivered_at: z.string().datetime().optional().nullable(),
});

export const updateBillingStatusSchema = z.object({
  order_ids: z
    .array(z.uuid("Pedido inválido"))
    .min(1, "Selecione ao menos um pedido"),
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
