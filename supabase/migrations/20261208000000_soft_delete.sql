-- =====================================================================
-- Soft delete em todo o sistema
-- =====================================================================
-- * Colunas deleted_at / deleted_by em orders, clients, weights,
--   bag_types e inventory_movements.
-- * DELETE físico bloqueado por trigger (nem pela API é possível apagar).
-- * Nomes únicos passam a valer só entre registros não excluídos.
-- * View consolidated_inventory ignora excluídos e respeita RLS
--   (security_invoker) — antes ela era legível até sem login.
-- Idempotente: pode rodar mais de uma vez.
-- =====================================================================

-- 1) Colunas ------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['orders','clients','weights','bag_types','inventory_movements']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (deleted_at)', t || '_deleted_at_idx', t);
  END LOOP;
END $$;

-- 2) Bloqueia DELETE físico ----------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_hard_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Exclusão definitiva não é permitida em %. Use a exclusão (soft delete) do sistema.', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

DO $$
DECLARE
  t text;
  pol record;
BEGIN
  FOREACH t IN ARRAY ARRAY['orders','clients','weights','bag_types','inventory_movements']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_no_hard_delete', t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_hard_delete()',
      t || '_no_hard_delete', t
    );

    -- Remove policies exclusivas de DELETE (ficam sem uso).
    FOR pol IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND cmd = 'DELETE'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
    END LOOP;
  END LOOP;
END $$;

-- 3) Unicidade de nome só entre ativos -----------------------------------
DO $$
DECLARE
  t text;
  con record;
BEGIN
  FOREACH t IN ARRAY ARRAY['clients','weights','bag_types']
  LOOP
    FOR con IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class r ON r.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = r.relnamespace
      WHERE n.nspname = 'public'
        AND r.relname = t
        AND c.contype = 'u'
        AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = r.oid AND attname = 'name')]::smallint[]
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', t, con.conname);
      EXECUTE format(
        'CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (name) WHERE deleted_at IS NULL',
        t || '_name_active_key', t
      );
    END LOOP;
  END LOOP;
END $$;

-- 4) View de estoque consolidado -----------------------------------------
-- saldo = entradas - saídas - pedidos, ignorando registros excluídos.
DROP VIEW IF EXISTS public.consolidated_inventory;

CREATE VIEW public.consolidated_inventory
WITH (security_invoker = true) AS
WITH movements AS (
  SELECT client_id, weight_id, bag_type_id, type, quantity
  FROM public.inventory_movements
  WHERE deleted_at IS NULL
),
active_orders AS (
  SELECT client_id, weight_id, bag_type_id, quantity
  FROM public.orders
  WHERE deleted_at IS NULL
),
ins AS (
  SELECT client_id, weight_id, bag_type_id, SUM(quantity) AS total
  FROM movements WHERE type = 'IN'
  GROUP BY client_id, weight_id, bag_type_id
),
outs AS (
  SELECT client_id, weight_id, bag_type_id, SUM(quantity) AS total
  FROM movements WHERE type = 'OUT'
  GROUP BY client_id, weight_id, bag_type_id
),
ords AS (
  SELECT client_id, weight_id, bag_type_id, SUM(quantity) AS total
  FROM active_orders
  GROUP BY client_id, weight_id, bag_type_id
),
combos AS (
  SELECT client_id, weight_id, bag_type_id FROM movements
  UNION
  SELECT client_id, weight_id, bag_type_id FROM active_orders
)
SELECT
  c.client_id,
  cl.name  AS client_name,
  c.weight_id,
  w.name   AS weight_name,
  c.bag_type_id,
  bt.name  AS bag_type_name,
  COALESCE(i.total, 0)::bigint AS total_in,
  COALESCE(o.total, 0)::bigint AS total_out,
  COALESCE(od.total, 0)::bigint AS total_orders,
  (COALESCE(i.total, 0) - COALESCE(o.total, 0) - COALESCE(od.total, 0))::bigint AS current_balance
FROM combos c
JOIN public.clients   cl ON cl.id = c.client_id AND cl.deleted_at IS NULL
JOIN public.weights   w  ON w.id  = c.weight_id
JOIN public.bag_types bt ON bt.id = c.bag_type_id
LEFT JOIN ins  i  ON i.client_id  = c.client_id AND i.weight_id  = c.weight_id AND i.bag_type_id  = c.bag_type_id
LEFT JOIN outs o  ON o.client_id  = c.client_id AND o.weight_id  = c.weight_id AND o.bag_type_id  = c.bag_type_id
LEFT JOIN ords od ON od.client_id = c.client_id AND od.weight_id = c.weight_id AND od.bag_type_id = c.bag_type_id;

REVOKE ALL ON public.consolidated_inventory FROM anon;
GRANT SELECT ON public.consolidated_inventory TO authenticated;

NOTIFY pgrst, 'reload schema';
