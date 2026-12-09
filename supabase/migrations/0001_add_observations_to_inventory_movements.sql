-- Adiciona coluna de observações na tabela inventory_movements
-- Rodar no SQL editor do Supabase ou via: supabase db push

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS observations TEXT;

COMMENT ON COLUMN inventory_movements.observations
  IS 'Observações livres sobre a movimentação (opcional)';
