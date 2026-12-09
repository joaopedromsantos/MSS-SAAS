-- Adiciona coluna delivered_at para rastrear quando o pedido foi efetivamente entregue.
-- delivery_date permanece como a data prevista/agendada de entrega.

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_delivered_at ON orders (delivered_at);
